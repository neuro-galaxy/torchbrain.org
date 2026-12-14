import { useMemo, useRef, useState, type ReactNode } from "react";
import Code from "../components/Code";
import { Reveal, Section } from "../components/Section";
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
const STEP_AT = [400, 2000, 3600, 5200];
const LOOP_MS = 8600;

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
        strokeWidth={1.2}
        vectorEffect="non-scaling-stroke"
      />
    );
  }
  return rec.trials.map((tr, i) => (
    <rect
      key={i}
      x={tr.start * 10}
      y={8}
      width={(tr.end - tr.start) * 10}
      height={VB_H - 16}
      rx={1}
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
  const [loop, setLoop] = useState(0);
  const rng = useRef(mulberry32(5));
  const [start, setStart] = useState(30);

  useInterval(
    () => {
      let next = elapsedRef.current + 100;
      if (next >= LOOP_MS) {
        next = 0;
        setLoop((l) => l + 1);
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
    "opens the file, reads no signals",
    "records the window, still reads nothing",
    `reads ${nSpikes} spike times in [${start}, ${end})`,
    `reads ${nHand} samples in [${start}, ${end})`,
  ];

  const annotations: Record<number, ReactNode> = {};
  effects.forEach((text, i) => {
    if (step >= i)
      annotations[i] = (
        <span
          key={`${loop}-${i}`}
          className="hidden animate-fade-in text-gray-500 italic sm:inline"
        >
          {"  # "}
          {text}
        </span>
      );
  });

  const memory = [
    { key: "spikes", shape: `(${nSpikes},)`, color: COLORS.irregular, at: 2 },
    { key: "vel", shape: `(${nHand}, 2)`, color: COLORS.regular, at: 3 },
  ].filter((m) => step >= m.at);

  return (
    <Section
      id="lazy"
      eyebrow="Lazy loading"
      more={{
        href: LINKS.ioGuide,
        label: "Read about saving and loading data",
      }}
      title="Only what you touch is read from disk."
      lead={
        <>
          Opening a recording reads none of its signals. Slicing only records
          the window. Data is pulled from the HDF5 file when you access a field,
          and only for that window, so you can train on datasets far bigger than
          your memory.
        </>
      }
    >
      <div ref={nearRef}>
        <div ref={viewRef} className="flex flex-col gap-4">
          <Reveal>
            <Code
              title="train.py"
              code={code}
              activeLine={step >= 0 ? step : null}
              dimFrom={step + 1}
              annotations={annotations}
            />
            <div className="mt-3 flex min-h-12 items-start gap-2 text-sm text-gray-300 sm:hidden">
              <i
                className="fa-solid fa-circle-info mt-1 text-flame"
                aria-hidden
              ></i>
              <span>{step >= 0 ? effects[step] : "Ready"}</span>
            </div>
          </Reveal>

          <Reveal delay={120}>
            <div className="grid grid-cols-1 gap-4 rounded-2xl border border-white/10 bg-white/[0.02] p-4 sm:p-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
              {/* file on disk */}
              <div>
                <div className="flex items-center justify-between gap-3 font-mono text-xs sm:text-sm">
                  <div className="flex items-center gap-2 text-gray-200">
                    <i
                      className="fa-solid fa-hard-drive text-gray-400"
                      aria-hidden
                    ></i>
                    session.h5
                  </div>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[11px] transition-colors duration-500 ${
                      step >= 0
                        ? "border-flame/50 bg-flame/10 text-flame"
                        : "border-white/15 text-gray-500"
                    }`}
                  >
                    {step >= 0 ? "open, lazy" : "on disk"}
                  </span>
                </div>

                <div className="relative mt-4 flex flex-col gap-2.5">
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
                        <div className="relative h-7 overflow-hidden rounded bg-white/[0.03]">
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
                              <g stroke="#3f3f46" fill="#3f3f46">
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
                    className="pointer-events-none absolute -top-1 -bottom-1 rounded-sm border-[1.5px] border-dashed border-data transition-[opacity,left] duration-500"
                    style={{
                      left: `${(start / DURATION) * 100}%`,
                      width: `${(WIN_LEN / DURATION) * 100}%`,
                      minWidth: 6,
                      opacity: step >= 1 ? 1 : 0,
                    }}
                  />
                </div>
                <div className="mt-1.5 flex justify-between font-mono text-[11px] text-gray-500">
                  <span>0 s</span>
                  <span>{DURATION} s</span>
                </div>
              </div>

              {/* memory */}
              <div className="flex flex-col rounded-xl border border-white/10 bg-[#121212] p-4">
                <div className="flex items-center gap-2 font-mono text-xs text-gray-300 sm:text-sm">
                  <i
                    className="fa-solid fa-memory text-gray-400"
                    aria-hidden
                  ></i>
                  in memory
                </div>
                <div className="mt-4 flex min-h-20 flex-col items-start gap-2">
                  {memory.length === 0 ? (
                    <span className="font-mono text-xs text-gray-600">
                      nothing loaded yet
                    </span>
                  ) : (
                    memory.map((m) => (
                      <span
                        key={`${loop}-${m.key}`}
                        className="animate-pop-in rounded-md border px-2.5 py-1.5 font-mono text-xs"
                        style={{
                          color: m.color,
                          borderColor: withAlpha(m.color, 0.4),
                          background: withAlpha(m.color, 0.08),
                        }}
                      >
                        {m.key} <span className="text-gray-400">{m.shape}</span>
                      </span>
                    ))
                  )}
                </div>
                <div className="mt-auto border-t border-white/10 pt-3 text-xs text-gray-400">
                  read from disk so far
                  <div className="mt-1 font-mono text-sm text-gray-100">
                    {read.length} of {FIELDS.length} fields,{" "}
                    {read.length ? WIN_LEN : 0} s of {DURATION} s
                  </div>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </Section>
  );
}

export default LazyDemo;
