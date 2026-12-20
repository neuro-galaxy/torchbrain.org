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
const READ_MS = 900; // how long reading a field takes in the animation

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
      let next = elapsedRef.current + 50;
      if (next >= LOOP_MS) {
        next = 0;
        setStart(Math.round(4 + rng.current() * (DURATION - 8)));
      }
      elapsedRef.current = next;
      setElapsed(next);
    },
    animate ? 50 : null,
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
    {
      key: "spikes",
      shape: `(${nSpikes},)`,
      src: "spikes.timestamps",
      color: COLORS.irregular,
      at: 2,
    },
    {
      key: "vel",
      shape: `(${nHand}, 2)`,
      src: "hand.vel",
      color: COLORS.regular,
      at: 3,
    },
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
          <div className="flex items-baseline justify-between font-mono text-[13px]">
            <span className="text-gray-100">session.h5</span>
            <span className="text-gray-400">
              {step < 0
                ? "on disk"
                : read.length === 0
                  ? "opened lazily, nothing read yet"
                  : `opened lazily, ${read.length} of ${FIELDS.length} fields read`}
            </span>
          </div>

          <div className="relative mt-3 flex flex-col gap-2.5 tall:gap-3">
            {FIELDS.map((f, i) => {
              const at = f.readAt;
              // How far the read of this field has got through the window.
              const p =
                at === undefined || step < at
                  ? 0
                  : reduced
                    ? 1
                    : Math.min(1, (elapsed - STEP_AT[at]) / READ_MS);
              const reading = p > 0 && p < 1;
              return (
                <div key={f.key}>
                  <div
                    className="mb-1 font-mono text-[12px] transition-colors duration-300 tall:text-[13px]"
                    style={{ color: p > 0 ? f.color : "#8b8f98" }}
                  >
                    {f.key}
                    {p > 0 && (
                      <span className="text-gray-400">
                        {reading ? "  reading…" : "  read"}
                      </span>
                    )}
                  </div>
                  <div className="relative h-10 overflow-hidden border border-white/[0.09] tall:h-12">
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
                              width={WIN_LEN * 10 * p}
                              height={VB_H}
                            />
                          </clipPath>
                        </defs>
                        <g stroke="#45454d" fill="#45454d">
                          {textures[i]}
                        </g>
                        <g
                          clipPath={`url(#lazy-win-${i})`}
                          stroke={f.color}
                          fill={f.color}
                        >
                          <rect
                            x={start * 10}
                            width={WIN_LEN * 10}
                            height={VB_H}
                            stroke="none"
                            fill={withAlpha(f.color, 0.2)}
                          />
                          {textures[i]}
                        </g>
                        {reading && (
                          <rect
                            x={start * 10 + WIN_LEN * 10 * p - 0.4}
                            width={0.8}
                            height={VB_H}
                            fill="#ffffff"
                          />
                        )}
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
          <div className="mt-2 flex justify-between font-mono text-[11px] text-gray-500">
            <span>0</span>
            <span>{DURATION / 2}</span>
            <span>{DURATION} s</span>
          </div>

          {/* memory */}
          <div className="mt-5 border-t border-white/[0.14] pt-3 font-mono text-[12px] tall:mt-6 tall:text-[13px]">
            <div className="flex flex-wrap justify-between gap-x-6 text-gray-400">
              <span>in memory</span>
              <span className="tabular-nums">
                read from disk:{" "}
                <span className="text-white">{read.length}</span> of{" "}
                {FIELDS.length} fields,{" "}
                <span className="text-white">
                  {read.length ? WIN_LEN : 0} s
                </span>{" "}
                of {DURATION} s
              </span>
            </div>
            <div className="mt-2 grid grid-cols-[auto_auto_minmax(0,1fr)] gap-x-6 gap-y-1">
              {memory.map((m) => {
                const has =
                  step >= m.at &&
                  (reduced || elapsed - STEP_AT[m.at] >= READ_MS);
                return (
                  <div key={m.key} className="contents">
                    <span style={{ color: has ? m.color : "#6b7280" }}>
                      {m.key}
                    </span>
                    <span
                      className={`tabular-nums ${has ? "text-white" : "text-gray-600"}`}
                    >
                      {has ? m.shape : "not loaded"}
                    </span>
                    <span className="truncate text-gray-500">
                      {has ? `${m.src}[${start}:${end}]` : ""}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </Slide>
  );
}

export default LazyDemo;
