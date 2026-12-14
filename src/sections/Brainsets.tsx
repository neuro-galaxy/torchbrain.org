import {
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type RefObject,
} from "react";
import { C, Reveal, Section } from "../components/Section";
import { LINKS, PERICH_SESSIONS } from "../lib/content";
import { useGrowingVisual, useInterval, useShouldAnimate } from "../lib/hooks";
import { mulberry32, uniform } from "../lib/random";

/* -------------------------------------------------------------------------- */
/* An animated `brainsets prepare` run                                        */
/* -------------------------------------------------------------------------- */

const BRAINSET = "perich_miller_population_2018";
const COMMAND = `brainsets prepare ${BRAINSET} --cores 8`;
const CORES = 8;

// Status updates made by this brainset's pipeline, and how long each takes in
// the animation (ms, min and max).
const STAGES: [string, number, number][] = [
  ["DOWNLOADING", 380, 950],
  ["Loading NWB", 120, 260],
  ["Extracting Metadata", 60, 140],
  ["Extracting Spikes", 160, 340],
  ["Extracting Behavior", 110, 250],
  ["Creating splits", 60, 120],
  ["Storing", 110, 230],
];

const HEADER = [
  `Preparing ${BRAINSET}...`,
  "Raw data directory: data/raw",
  "Processed data directory: data/processed",
  `Building temporary virtual environment for .../${BRAINSET}/pipeline.py`,
  `Discovered ${PERICH_SESSIONS.length} manifest items.`,
];

const TYPE_MS = 28;
const TYPED_AT = 500 + COMMAND.length * TYPE_MS;
const HEADER_AT = [300, 450, 600, 850, 1750].map((t) => TYPED_AT + t);
const SIM_AT = HEADER_AT[HEADER_AT.length - 1] + 350;
const SPEED = 1.5; // simulated ms per real ms

interface Schedule {
  id: string;
  start: number;
  bounds: number[]; // end time of each stage
}

function makeSchedule(): { items: Schedule[]; end: number } {
  const rng = mulberry32(111);
  const free = new Array(CORES).fill(0);
  const items = PERICH_SESSIONS.map((id) => {
    const w = free.indexOf(Math.min(...free));
    const start = free[w] + uniform(rng, 10, 60);
    let t = start;
    const bounds = STAGES.map(([, lo, hi]) => (t += uniform(rng, lo, hi)));
    free[w] = t;
    return { id, start, bounds };
  });
  return { items, end: Math.max(...free) };
}

function statusAt(item: Schedule, t: number): string | null {
  if (t < item.start) return null;
  const i = item.bounds.findIndex((b) => t < b);
  return i === -1 ? "DONE" : STAGES[i][0];
}

function statusClass(status: string) {
  if (status.includes("DONE")) return "text-emerald-400";
  if (status.includes("FAILED")) return "text-red-400";
  if (status.includes("DOWNLOADING")) return "text-blue-400";
  return "text-yellow-300/90";
}

/** The terminal's text metrics on [mobile, sm+], as set by its classes. */
const TERM = {
  fontSize: [11, 12.5],
  lineHeight: [18, 21],
  padX: [12, 16],
  padY: [7, 12],
};
const CHAR_W = 0.6; // JetBrains Mono's advance width, in em

// The terminal's body (below its title bar) shows a whole number of lines. Its
// base size fits the smallest screens (5 lines on mobile, 11 on desktop), and
// it grows into spare height on taller ones: up to 3.4x on mobile, where it
// has the section to itself, and 1.6x on desktop, where the whole log fits.
const BODY_LINES = [5, 11];
const MAX_SCALE = [3.4, 1.6];
const bodyHeight = (i: number, scale = 1) =>
  Math.round(2 * TERM.padY[i] + BODY_LINES[i] * TERM.lineHeight[i] * scale);

const SM_UP = "(min-width: 640px)";

function subscribeSmUp(cb: () => void) {
  const mq = window.matchMedia(SM_UP);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

/** Whether the screen is at least Tailwind's `sm` breakpoint wide. */
function useSmUp(): boolean {
  return useSyncExternalStore(
    subscribeSmUp,
    () => window.matchMedia(SM_UP).matches,
    () => true,
  );
}

function Terminal({
  bodyRef,
  size,
  smUp,
}: {
  bodyRef: RefObject<HTMLDivElement | null>;
  /** The body's size, which sets how many lines and columns it shows. */
  size: { width: number; height: number };
  smUp: boolean;
}) {
  const [viewRef, animate, reduced] = useShouldAnimate<HTMLDivElement>({
    threshold: 0.3,
  });
  const schedule = useMemo(makeSchedule, []);
  const simEnd = SIM_AT + schedule.end / SPEED;
  const loopMs = simEnd + 4500;

  const [clock, setClock] = useState(0);
  const clockRef = useRef(0);
  useInterval(
    () => {
      clockRef.current =
        clockRef.current + 50 >= loopMs ? 0 : clockRef.current + 50;
      setClock(clockRef.current);
    },
    animate ? 50 : null,
  );

  // Without motion, show a run in progress.
  const t = reduced ? SIM_AT + (schedule.end * 0.4) / SPEED : clock;
  const typed = COMMAND.slice(0, Math.max(0, Math.floor((t - 500) / TYPE_MS)));
  const header = HEADER.filter((_, i) => t >= HEADER_AT[i]);
  const simT = (t - SIM_AT) * SPEED;
  const running = t >= SIM_AT;

  const rows: { id: string; status: string }[] = [];
  const summary = new Map<string, number>();
  if (running) {
    for (const item of schedule.items) {
      const status = statusAt(item, simT);
      if (!status) continue;
      summary.set(status, (summary.get(status) ?? 0) + 1);
      if (status !== "DONE") rows.push({ id: item.id, status });
    }
  }
  const finished = running && t >= simEnd;

  const m = smUp ? 1 : 0;
  const lineH = TERM.lineHeight[m];
  const padX = TERM.padX[m];
  const padY = TERM.padY[m];
  const lines = Math.max(1, Math.floor((size.height - 2 * padY) / lineH));
  const cols = size.width
    ? Math.floor((size.width - 2 * padX) / (TERM.fontSize[m] * CHAR_W))
    : Infinity;
  // Like a live display, cut rows to the terminal's width, from the session id.
  const fit = (id: string, status: string) =>
    id.length + status.length + 2 <= cols
      ? id
      : `${id.slice(0, Math.max(4, cols - status.length - 3))}…`;

  return (
    <div
      ref={viewRef}
      className="flex grow flex-col overflow-hidden rounded-xl border border-white/10 bg-[#0b0b0b] shadow-[0_30px_80px_-30px_rgba(0,0,0,0.9)]"
    >
      <div className="flex items-center gap-2 border-b border-white/[0.07] bg-white/[0.03] px-3 py-1.5 sm:px-4 sm:py-2">
        <span className="size-2.5 rounded-full bg-[#ff5f57]/80" />
        <span className="size-2.5 rounded-full bg-[#febc2e]/80" />
        <span className="size-2.5 rounded-full bg-[#28c840]/80" />
        <span className="ml-2 font-mono text-xs text-gray-500">bash</span>
      </div>
      <div
        ref={bodyRef}
        className="relative grow"
        style={{ minHeight: bodyHeight(m) }}
      >
        {/* The screen: a whole number of lines. The output is anchored to its
            bottom and at least as tall, so it starts at the top, then scrolls
            up once it fills the screen, as in a real terminal. Lines don't
            wrap: they fade out at the right edge. */}
        <div
          className="absolute overflow-hidden [mask-image:linear-gradient(90deg,#000_calc(100%-1.5rem),transparent)]"
          style={{ top: padY, left: padX, right: padX, height: lines * lineH }}
        >
          <pre
            className="absolute inset-x-0 bottom-0 min-h-full font-mono text-[11px] leading-[18px] whitespace-pre text-gray-200 sm:text-[12.5px] sm:leading-[21px]"
            aria-label={`Terminal running: ${COMMAND}`}
          >
            <div>
              <span className="text-gray-500 select-none">$ </span>
              <span className="text-emerald-300">{typed.split(" ")[0]}</span>
              {typed.includes(" ") && (
                <span>{typed.slice(typed.indexOf(" "))}</span>
              )}
              {t < TYPED_AT && <span className="animate-caret">▌</span>}
            </div>
            {header.map((line) => (
              <div key={line}>{line}</div>
            ))}
            {rows.map((r) => (
              <div key={r.id} className="overflow-hidden whitespace-pre">
                {fit(r.id, r.status)}:{" "}
                <span className={statusClass(r.status)}>{r.status}</span>
              </div>
            ))}
            {running && (
              <div>
                Summary:{" "}
                {[...summary.entries()].map(([status, n], i) => (
                  <span key={status}>
                    {i > 0 && " | "}
                    <span className="whitespace-nowrap">
                      {n} <span className={statusClass(status)}>{status}</span>
                    </span>
                  </span>
                ))}
              </div>
            )}
            {finished && (
              <div>
                <span className="text-gray-500 select-none">$ </span>
                <span className="animate-caret">▌</span>
              </div>
            )}
          </pre>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Section                                                                    */
/* -------------------------------------------------------------------------- */

/** What the `brainsets` tool does for you. */
const FEATURES: { icon: string; title: string; body: ReactNode }[] = [
  {
    icon: "fa-cube",
    title: "Reproducible",
    body: (
      <>
        Each pipeline pins its own dependencies and runs in a fresh, isolated
        environment built with uv.
      </>
    ),
  },
  {
    icon: "fa-bolt",
    title: "Parallel",
    body: (
      <>
        Sessions download and process in parallel with{" "}
        <span className="whitespace-nowrap">
          <C>--cores N</C>.
        </span>
      </>
    ),
  },
  {
    icon: "fa-laptop",
    title: "Runs anywhere",
    body: <>The same command works on your laptop and on a compute cluster.</>,
  },
  {
    icon: "fa-code",
    title: "Your own data",
    body: (
      <>
        Write a pipeline in three methods (manifest, download, process) and run
        it with{" "}
        <span className="whitespace-nowrap">
          <C>--local</C>.
        </span>
      </>
    ),
  },
];

/**
 * The features: a list beside the terminal on desktop, a 2x2 grid below it on
 * tablets. Phones skip them and give the terminal the room.
 */
function Features() {
  return (
    <ul className="grid grid-cols-2 gap-x-6 gap-y-6 lg:grid-cols-1 lg:gap-y-7">
      {FEATURES.map((f) => (
        <li key={f.title} className="flex gap-3">
          <span
            className="mt-0.5 w-4 shrink-0 text-center text-flame"
            aria-hidden
          >
            <i className={`fa-solid ${f.icon}`}></i>
          </span>
          <div>
            <div className="text-lg/6 font-semibold text-gray-100">
              {f.title}
            </div>
            <p className="mt-1 text-base text-pretty text-gray-400">{f.body}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

function Brainsets() {
  const smUp = useSmUp();
  const m = smUp ? 1 : 0;
  const { outerRef, outerStyle, visualRef, size } = useGrowingVisual<
    HTMLDivElement,
    HTMLDivElement
  >(() => bodyHeight(m, MAX_SCALE[m]));

  return (
    <Section
      id="brainsets"
      eyebrow="brainsets"
      more={{ href: LINKS.pipelineGuide, label: "Read the brainsets guide" }}
      title="Reproducible preprocessing, in parallel."
      lead={
        <>
          A brainset pipeline describes how to download a dataset and convert it
          to the <span className="font-mono text-white">torch_brain</span>{" "}
          format. The <C>brainsets</C> CLI runs it in an isolated environment
          with pinned dependencies, processing sessions in parallel.
        </>
      }
    >
      {/* Stacked on mobile and tablet; the terminal on the left on desktop. */}
      <div
        ref={outerRef}
        className="flex grow flex-col gap-[clamp(1.25rem,calc(6svh-1rem),3.5rem)] lg:grid lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-x-12"
        style={outerStyle}
      >
        <Reveal className="flex grow flex-col">
          <Terminal bodyRef={visualRef} size={size} smUp={smUp} />
        </Reveal>
        <Reveal delay={120} className="hidden flex-col justify-center sm:flex">
          <Features />
        </Reveal>
      </div>
    </Section>
  );
}

export default Brainsets;
