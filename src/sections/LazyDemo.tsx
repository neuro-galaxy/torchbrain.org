import { useMemo, useRef, useState, type ReactNode } from "react";
import Code from "../components/Code";
import { Eyebrow, Lead, More, Slide, Title } from "../components/Section";
import { COLORS, withAlpha } from "../lib/colors";
import { LINKS } from "../lib/content";
import { useInView, useInterval, useShouldAnimate } from "../lib/hooks";
import { mulberry32 } from "../lib/random";
import {
  countEvents,
  countSamples,
  makeReachRecording,
  type ReachRecording,
} from "../lib/synth";

const DURATION = 60; // seconds in the file
const WIN_LEN = 2;
const VB_W = 600; // svg viewBox width: 10 units per second
const VB_H = 28;

// Times (ms into each loop) at which each line of code runs, and the loop length.
const STEP_AT = [500, 2300, 4100, 5900];
const LOOP_MS = 9400;

interface Field {
  key: string;
  color: string;
  kind: "events" | "wave" | "intervals";
  readAt?: number; // step that reads it
}

const FIELDS: Field[] = [
  {
    key: "spikes.timestamps",
    color: COLORS.irregular,
    kind: "events",
    readAt: 2,
  },
  { key: "spikes.unit_index", color: COLORS.irregular, kind: "events" },
  { key: "lfp.raw", color: COLORS.regular, kind: "wave" },
  { key: "hand.vel", color: COLORS.regular, kind: "wave", readAt: 3 },
  { key: "trials", color: COLORS.interval, kind: "intervals" },
];

/** SVG texture of a field, over the whole file. */
function fieldTexture(
  field: Field,
  rec: ReachRecording,
  index: number,
): ReactNode {
  if (field.kind === "events") {
    // Histogram of spike counts in 0.1s bins.
    const counts = new Array(VB_W).fill(0);
    rec.spikeTimes.forEach(
      (t) => counts[Math.min(VB_W - 1, Math.floor(t * 10))]++,
    );
    const max = Math.max(...counts);
    const d = counts
      .map((c, i) => {
        const h = Math.max(2, (c / max) * (VB_H - 6));
        const y = index % 2 ? 3 : VB_H - 3 - h; // vary the look between the rows
        return `M${i + 0.5} ${y.toFixed(1)}v${h.toFixed(1)}`;
      })
      .join("");
    return <path d={d} strokeWidth={1} vectorEffect="non-scaling-stroke" />;
  }
  if (field.kind === "wave") {
    const isLfp = field.key.startsWith("lfp");
    const values = isLfp ? rec.lfp[0] : rec.handVel[0];
    const rate = isLfp ? rec.lfpRate : rec.handRate;
    const pts: string[] = [];
    for (let x = 0; x <= VB_W; x += 0.5) {
      const i = Math.min(values.length - 1, Math.round((x / 10) * rate));
      pts.push(`${x},${(VB_H / 2 - values[i] * (VB_H / 2 - 3)).toFixed(1)}`);
    }
    return (
      <polyline
        points={pts.join(" ")}
        fill="none"
        strokeWidth={1}
        vectorEffect="non-scaling-stroke"
      />
    );
  }
  return rec.trials.map((tr, i) => (
    <rect
      key={i}
      x={tr.start * 10}
      y={9}
      width={(tr.end - tr.start) * 10}
      height={VB_H - 18}
    />
  ));
}

function LazyDemo() {
  const [nearRef, near] = useInView<HTMLDivElement>({
    once: true,
    rootMargin: "600px",
  });
  const [viewRef, animate, reduced] = useShouldAnimate<HTMLDivElement>({
    threshold: 0.3,
  });
  const rec = useMemo(
    () => (near ? makeReachRecording(11, DURATION, 12, 1) : null),
    [near],
  );
  const textures = useMemo(
    () => (rec ? FIELDS.map((f, i) => fieldTexture(f, rec, i)) : null),
    [rec],
  );

  const [elapsed, setElapsed] = useState(0);
  const elapsedRef = useRef(0);
  const rng = useRef(mulberry32(5));
  const [start, setStart] = useState(30);

  useInterval(
    () => {
      let next = elapsedRef.current + 100;
      if (next >= LOOP_MS) {
        next = 0;
        setStart(Math.round(4 + rng.current() * (DURATION - 8)));
      }
      elapsedRef.current = next;
      setElapsed(next);
    },
    animate ? 100 : null,
  );

  // Which line has run (-1: none yet). Without motion, show the end state.
  const step = reduced ? 3 : STEP_AT.filter((t) => elapsed >= t).length - 1;
  const end = start + WIN_LEN;
  const nSpikes = rec ? countEvents(rec.spikeTimes, start, end) : 0;
  const nHand = rec
    ? countSamples(rec.handRate, rec.handVel[0].length, start, end)
    : 0;
  const read = FIELDS.filter((f) => f.readAt !== undefined && step >= f.readAt);

  const code = `data = Data.load("session.h5")
window = data.slice(${start.toFixed(1)}, ${end.toFixed(1)})
spikes = window.spikes.timestamps
vel = window.hand.vel`;

  const effects = [
    "Opens the file. No signals are read.",
    "Records the window. Still nothing is read.",
    `Reads ${nSpikes} spike times, only in [${start}, ${end}) s.`,
    `Reads ${nHand} samples of hand velocity, only in [${start}, ${end}) s.`,
  ];

  const memory = [
    { key: "spikes", shape: `(${nSpikes},)`, color: COLORS.irregular, at: 2 },
    { key: "vel", shape: `(${nHand}, 2)`, color: COLORS.regular, at: 3 },
  ];

  return (
    <Slide id="lazy">
      <div
        ref={nearRef}
        className="grid grid-cols-1 gap-x-14 gap-y-10 md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] md:items-center"
      >
        <div>
          <Eyebrow>Lazy loading</Eyebrow>
          <Title>Only what you touch is read from disk.</Title>
          <Lead className="mt-4">
            Opening a recording reads none of its signals. Slicing only records
            the window. Data is pulled from the HDF5 file when you access a
            field, and only for that window, so you can train on datasets far
            bigger than your memory.
          </Lead>
          <div ref={viewRef}>
            <Code
              className="mt-6"
              code={code}
              activeLine={step >= 0 ? step : null}
              dimFrom={step + 1}
            />
            <p className="mt-3 flex min-h-6 items-baseline gap-2 text-sm text-gray-300">
              <span className="font-mono text-gray-500">
                {step >= 0 ? `line ${step + 1}` : ""}
              </span>
              <span key={`${start}-${step}`} className="animate-fade-in">
                {step >= 0 ? effects[step] : ""}
              </span>
            </p>
          </div>
          <More href={LINKS.ioGuide} className="mt-4">
            Read about saving and loading data
          </More>
        </div>

        {/* the file on disk, and what is in memory */}
        <div className="md:order-first">
          <div className="flex items-baseline justify-between font-mono text-xs">
            <span className="text-gray-100">session.h5</span>
            <span className="text-gray-500">
              {step >= 0 ? "opened, lazy" : "on disk"}
            </span>
          </div>

          <div className="relative mt-3 flex flex-col gap-2">
            {FIELDS.map((f, i) => {
              const isRead = read.includes(f);
              return (
                <div key={f.key}>
                  <div
                    className="mb-1 font-mono text-[11px] transition-colors duration-500"
                    style={{ color: isRead ? f.color : "#6b7280" }}
                  >
                    {f.key}
                  </div>
                  <div className="relative h-7 overflow-hidden bg-white/[0.025] tall:h-8">
                    {textures && (
                      <svg
                        viewBox={`0 0 ${VB_W} ${VB_H}`}
                        preserveAspectRatio="none"
                        className="absolute inset-0 h-full w-full"
                        aria-hidden
                      >
                        <defs>
                          <clipPath id={`lazy-win-${i}`}>
                            <rect
                              x={start * 10}
                              y={0}
                              width={WIN_LEN * 10}
                              height={VB_H}
                            />
                          </clipPath>
                        </defs>
                        <g stroke="#3a3a40" fill="#3a3a40">
                          {textures[i]}
                        </g>
                        <g
                          clipPath={`url(#lazy-win-${i})`}
                          stroke={f.color}
                          fill={f.color}
                          className="transition-opacity duration-500"
                          style={{ opacity: isRead ? 1 : 0 }}
                        >
                          <rect
                            x={start * 10}
                            width={WIN_LEN * 10}
                            height={VB_H}
                            stroke="none"
                            fill={withAlpha(f.color, 0.14)}
                          />
                          {textures[i]}
                        </g>
                      </svg>
                    )}
                  </div>
                </div>
              );
            })}

            {/* the recorded slice window, across all fields */}
            <div
              className="pointer-events-none absolute -top-1 -bottom-1 border border-dashed border-white/80 transition-[opacity,left] duration-500"
              style={{
                left: `${(start / DURATION) * 100}%`,
                width: `${(WIN_LEN / DURATION) * 100}%`,
                minWidth: 6,
                opacity: step >= 1 ? 1 : 0,
              }}
            />
          </div>
          <div className="mt-2 flex justify-between border-t border-white/20 pt-1 font-mono text-[11px] text-gray-500">
            <span>0</span>
            <span>{DURATION / 2}</span>
            <span>{DURATION} s</span>
          </div>

          {/* memory */}
          <div className="mt-6 grid grid-cols-1 items-baseline gap-x-6 gap-y-1 sm:grid-cols-[auto_minmax(0,1fr)_auto] border-t border-white/[0.14] pt-4 font-mono text-xs">
            <span className="text-gray-500">in memory</span>
            <span className="flex flex-wrap gap-x-5 gap-y-1">
              {memory.map((m) => (
                <span
                  key={m.key}
                  className="transition-opacity duration-500"
                  style={{ opacity: step >= m.at ? 1 : 0.25 }}
                >
                  <span style={{ color: step >= m.at ? m.color : "#6b7280" }}>
                    {m.key}
                  </span>{" "}
                  <span className="text-gray-400 tabular-nums">
                    {step >= m.at ? m.shape : "(not read)"}
                  </span>
                </span>
              ))}
            </span>
            <span className="text-gray-400 tabular-nums sm:text-right">
              <span className="text-gray-100">{read.length}</span> of{" "}
              {FIELDS.length} fields,{" "}
              <span className="text-gray-100">
                {read.length ? WIN_LEN : 0} s
              </span>{" "}
              of {DURATION} s
            </span>
          </div>
        </div>
      </div>
    </Slide>
  );
}

export default LazyDemo;
