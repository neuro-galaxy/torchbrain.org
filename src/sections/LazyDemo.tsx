import {
  Fragment,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { Reveal, Section } from "../components/Section";
import { COLORS, withAlpha } from "../lib/colors";
import { LINKS } from "../lib/content";
import { TOKEN_CLASS, TYPE_CLASS, tokenizePython } from "../lib/highlight";
import {
  useGrowingVisual,
  useInView,
  useInterval,
  useShouldAnimate,
} from "../lib/hooks";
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

/* -------------------------------------------------------------------------- */
/* Layout                                                                     */
/* -------------------------------------------------------------------------- */

// The file's fields are drawn as lanes. On mobile, each lane's label sits on
// the lane itself; from `sm` on, the labels get their own column.
const LANE_H: [number, number] = [13, 26]; // base height, on [mobile, sm+]
const LANE_GAP: [number, number] = [3, 8];
const LABEL_W = 136; // the label column, from `sm` on
// How much taller than their base size the lanes may grow to fill spare
// height, on [mobile, sm+]. They are thin on phones, so they may grow a bit
// more there.
const MAX_SCALE: [number, number] = [2.5, 1.5];

function lanesLayout(sm: boolean, scale = 1) {
  const h = LANE_H[sm ? 1 : 0] * scale;
  const gap = LANE_GAP[sm ? 1 : 0] * scale;
  return { h, gap, total: FIELDS.length * h + (FIELDS.length - 1) * gap };
}

// The lanes' size depends on the screen, not on their own width (which is
// narrower on desktop, where they sit beside the code, than on a tablet).
const SM_QUERY = "(min-width: 640px)";
function subscribeSm(cb: () => void) {
  const mq = window.matchMedia(SM_QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
function useSmUp(): boolean {
  return useSyncExternalStore(
    subscribeSm,
    () => window.matchMedia(SM_QUERY).matches,
    () => true,
  );
}

/* -------------------------------------------------------------------------- */
/* The file on disk                                                           */
/* -------------------------------------------------------------------------- */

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

/** The file's fields as lanes, filling the given size. */
function DiskLanes({
  textures,
  read,
  start,
  sliced,
  sm,
  width,
  height,
}: {
  textures: ReactNode[] | null;
  read: Field[];
  start: number;
  /** Whether the slice window has been recorded yet. */
  sliced: boolean;
  sm: boolean;
  width: number;
  height: number;
}) {
  const scale = Math.min(
    MAX_SCALE[sm ? 1 : 0],
    Math.max(1, height / lanesLayout(sm).total),
  );
  const { h, gap, total } = lanesLayout(sm, scale);
  const labelW = sm ? LABEL_W : 0;
  const laneW = Math.max(0, width - labelW);

  return (
    <>
      {FIELDS.map((f, i) => {
        const top = i * (h + gap);
        const isRead = read.includes(f);
        return (
          <Fragment key={f.key}>
            <div
              className="absolute right-0 overflow-hidden rounded-sm bg-white/[0.03]"
              style={{ top, height: h, left: labelW }}
            >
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
            <div
              className={`absolute left-0 -translate-y-1/2 font-mono transition-colors duration-500 ${
                sm
                  ? "text-xs"
                  : "z-10 rounded-r-sm bg-ink/85 pr-1.5 text-[10px] leading-[13px]"
              }`}
              style={{
                top: top + h / 2,
                color: isRead ? f.color : "#6b7280",
              }}
            >
              {f.key}
            </div>
          </Fragment>
        );
      })}

      {/* the recorded slice window, across all fields */}
      <div
        className="pointer-events-none absolute rounded-sm border-[1.5px] border-dashed border-data bg-data/[0.04] shadow-[0_0_24px_-6px_rgba(252,211,77,0.45)] transition-[opacity,left] duration-500"
        style={{
          top: -4,
          height: total + 8,
          left: labelW + (start / DURATION) * laneW,
          width: Math.max(6, (WIN_LEN / DURATION) * laneW),
          opacity: sliced ? 1 : 0,
        }}
      />
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* The code that drives it                                                    */
/* -------------------------------------------------------------------------- */

/**
 * The 4 lines of code, run one by one. Each line's effect shows as a comment
 * once it has run: above the line on desktop (where the code is narrow),
 * after it on tablets, and not at all on phones (the info line says it).
 */
function CodeLines({
  code,
  effects,
  step,
  loop,
}: {
  code: string;
  effects: string[];
  step: number;
  loop: number;
}) {
  const lines = useMemo(() => tokenizePython(code), [code]);
  return (
    <pre className="overflow-x-auto px-3 py-2.5 font-mono text-[12px] leading-5 sm:px-4 sm:py-3 sm:leading-6 md:text-[13px] lg:py-4 lg:leading-7">
      <code>
        {lines.map((tokens, i) => {
          const comment = step >= i && (
            <span key={loop} className="animate-fade-in">
              # {effects[i]}
            </span>
          );
          return (
            <div
              key={i}
              className={`-mx-2 rounded px-2 transition-[background-color,opacity] duration-300 ${
                i > 0 ? "lg:mt-2" : ""
              } ${i === step ? "bg-white/[0.08]" : ""} ${
                i > step ? "opacity-30" : ""
              }`}
            >
              <div className="hidden text-gray-500 italic lg:block">
                {comment || " "}
              </div>
              <div>
                {tokens.map((t, j) => (
                  <span
                    key={j}
                    className={
                      (t.kind === "class" || t.kind === "plain") &&
                      TYPE_CLASS[t.text]
                        ? TYPE_CLASS[t.text]
                        : TOKEN_CLASS[t.kind]
                    }
                  >
                    {t.text}
                  </span>
                ))}
                <span className="hidden text-gray-500 italic sm:inline lg:hidden">
                  {"  "}
                  {comment}
                </span>
              </div>
            </div>
          );
        })}
      </code>
    </pre>
  );
}

/* -------------------------------------------------------------------------- */
/* Section                                                                    */
/* -------------------------------------------------------------------------- */

function LazyDemo() {
  const [nearRef, near] = useInView<HTMLDivElement>({
    once: true,
    rootMargin: "600px",
  });
  const [viewRef, animate, reduced] = useShouldAnimate<HTMLDivElement>({
    threshold: 0.3,
  });
  const sm = useSmUp();
  const { outerRef, outerStyle, visualRef, size } = useGrowingVisual<
    HTMLDivElement,
    HTMLDivElement
  >(() => lanesLayout(sm, MAX_SCALE[sm ? 1 : 0]).total);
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
        // On phones the lane labels sit on the lanes' left part: keep the
        // window clear of them.
        const lo = sm ? 4 : 22;
        setStart(Math.round(lo + rng.current() * (DURATION - 4 - lo)));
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
          Data is pulled from the HDF5 file only when you access a field, and
          only for the window you sliced, so you can train on datasets far
          bigger than your memory.
        </>
      }
    >
      <div
        ref={(el) => {
          nearRef.current = el;
          outerRef.current = el;
        }}
        className="flex grow flex-col"
        style={outerStyle}
      >
        <Reveal className="flex grow flex-col">
          <div
            ref={viewRef}
            className="flex grow flex-col lg:flex-row lg:gap-8"
          >
            {/* the code, run line by line */}
            <div className="min-w-0 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-[#121212] shadow-[0_20px_60px_-30px_rgba(0,0,0,0.8)] lg:w-[23rem]">
              <div className="hidden items-center gap-2 border-b border-white/[0.07] bg-white/[0.02] px-4 py-2 font-mono text-xs text-gray-400 sm:flex">
                <span className="flex gap-1.5" aria-hidden>
                  <span className="size-2.5 rounded-full bg-white/10" />
                  <span className="size-2.5 rounded-full bg-white/10" />
                  <span className="size-2.5 rounded-full bg-white/10" />
                </span>
                <span className="ml-2">train.py</span>
              </div>
              <CodeLines
                code={code}
                effects={effects}
                step={step}
                loop={loop}
              />
            </div>

            {/* on phones, what the current line does */}
            <div className="mt-2 flex items-center gap-2 text-sm text-gray-300 sm:hidden">
              <span className="text-flame">
                <i className="fa-solid fa-circle-info" aria-hidden></i>
              </span>
              <span key={`${loop}-${step}`} className="animate-fade-in">
                {step >= 0 ? effects[step] : "Ready"}
              </span>
            </div>

            {/* the file on disk, and what is in memory */}
            <div className="mt-4 flex min-w-0 grow flex-col sm:mt-6 lg:mt-0">
              <div className="flex items-center justify-between gap-3 font-mono text-xs sm:text-sm">
                <div className="flex items-center gap-2 text-gray-200">
                  <span className="text-gray-400">
                    <i className="fa-solid fa-hard-drive" aria-hidden></i>
                  </span>
                  session.h5
                  <span
                    className={`ml-1 hidden rounded-full border px-2 py-0.5 text-[11px] transition-colors duration-500 sm:inline ${
                      step >= 0
                        ? "border-flame/50 bg-flame/10 text-flame"
                        : "border-white/15 text-gray-500"
                    }`}
                  >
                    {step >= 0 ? "open, lazy" : "on disk"}
                  </span>
                </div>
                <div className="text-[11px] whitespace-nowrap text-gray-500 sm:text-xs">
                  read{" "}
                  <span className="text-gray-200 tabular-nums">
                    {read.length} of {FIELDS.length} fields,{" "}
                    {read.length ? WIN_LEN : 0} s of {DURATION} s
                  </span>
                </div>
              </div>

              <div
                ref={visualRef}
                className="relative mt-2.5 grow sm:mt-4"
                style={{ minHeight: lanesLayout(sm).total }}
              >
                {size.width > 0 && (
                  <DiskLanes
                    textures={textures}
                    read={read}
                    start={start}
                    sliced={step >= 1}
                    sm={sm}
                    width={size.width}
                    height={size.height}
                  />
                )}
              </div>
              <div
                className="mt-2 hidden justify-between font-mono text-[11px] text-gray-500 sm:flex"
                style={{ paddingLeft: LABEL_W }}
              >
                <span>0 s</span>
                <span>{DURATION} s</span>
              </div>

              {/* memory */}
              <div className="mt-3 flex min-h-5 flex-wrap items-center gap-x-2 gap-y-1 font-mono text-xs sm:mt-4 sm:min-h-8 sm:gap-x-3 sm:text-sm">
                <span className="flex items-center gap-2 text-gray-400">
                  <span className="hidden sm:inline">
                    <i className="fa-solid fa-memory" aria-hidden></i>
                  </span>
                  <span>
                    in memory<span className="sm:hidden">:</span>
                  </span>
                </span>
                {memory.length === 0 ? (
                  <span className="text-gray-600">nothing loaded yet</span>
                ) : (
                  memory.map((m, i) => (
                    <Fragment key={`${loop}-${m.key}`}>
                      {i > 0 && (
                        <span className="text-gray-600 sm:hidden">·</span>
                      )}
                      <span
                        className="animate-pop-in sm:rounded-md sm:border sm:px-2.5 sm:py-1 sm:text-xs"
                        style={
                          sm
                            ? {
                                color: m.color,
                                borderColor: withAlpha(m.color, 0.4),
                                background: withAlpha(m.color, 0.08),
                              }
                            : { color: m.color }
                        }
                      >
                        {m.key} <span className="text-gray-400">{m.shape}</span>
                      </span>
                    </Fragment>
                  ))
                )}
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </Section>
  );
}

export default LazyDemo;
