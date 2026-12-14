import { useMemo, useRef, useState, type ReactNode } from "react";
import { C, Reveal, Section } from "../components/Section";
import {
  BRAINSET_GROUPS,
  LINKS,
  NUM_BRAINSETS,
  PERICH_SESSIONS,
} from "../lib/content";
import { useInterval, useShouldAnimate } from "../lib/hooks";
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

function Terminal() {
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

  return (
    <div
      ref={viewRef}
      className="overflow-hidden rounded-xl border border-white/10 bg-[#0b0b0b] shadow-[0_30px_80px_-30px_rgba(0,0,0,0.9)]"
    >
      <div className="flex items-center gap-2 border-b border-white/[0.07] bg-white/[0.03] px-4 py-2">
        <span className="size-2.5 rounded-full bg-[#ff5f57]/80" />
        <span className="size-2.5 rounded-full bg-[#febc2e]/80" />
        <span className="size-2.5 rounded-full bg-[#28c840]/80" />
        <span className="ml-2 font-mono text-xs text-gray-500">bash</span>
      </div>
      <pre
        className="h-[348px] overflow-x-auto px-4 py-3 font-mono text-[11px] leading-5 text-gray-200 sm:h-[372px] sm:text-[12.5px] sm:leading-[21px]"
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
          <div key={r.id}>
            {r.id}: <span className={statusClass(r.status)}>{r.status}</span>
          </div>
        ))}
        {running && (
          <div>
            Summary:{" "}
            {[...summary.entries()].map(([status, n], i) => (
              <span key={status}>
                {i > 0 && " | "}
                {n} <span className={statusClass(status)}>{status}</span>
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
  );
}

/* -------------------------------------------------------------------------- */
/* Section                                                                    */
/* -------------------------------------------------------------------------- */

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
        Sessions download and process in parallel with <C>--cores N</C>.
      </>
    ),
  },
  {
    icon: "fa-laptop",
    title: "Runs anywhere",
    body: <>The same command works on your laptop and on a compute cluster.</>,
  },
  {
    icon: "fa-terminal",
    title: "One CLI",
    body: (
      <>
        No setup scripts: <C>brainsets prepare</C> works for every brainset.
      </>
    ),
  },
];

function Brainsets() {
  return (
    <Section
      id="brainsets"
      eyebrow="brainsets"
      more={{ href: LINKS.pipelineGuide, label: "Read the brainsets guide" }}
      title={`${NUM_BRAINSETS} public datasets, one command away.`}
      lead={
        <>
          Each brainset pipeline downloads a public dataset and converts it to
          the <span className="font-mono text-white">torch_brain</span> format,
          in an isolated environment with pinned dependencies. Each one comes
          with a ready-to-use <C>Dataset</C> class.
        </>
      }
    >
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,0.55fr)]">
        <Reveal>
          <Terminal />
        </Reveal>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
          {FEATURES.map((f, i) => (
            <Reveal key={f.title} delay={i * 90}>
              <div className="flex gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-4">
                <i
                  className={`fa-solid ${f.icon} mt-1 w-4 text-flame`}
                  aria-hidden
                ></i>
                <div>
                  <div className="font-semibold">{f.title}</div>
                  <div className="mt-1 text-sm text-gray-300">{f.body}</div>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </div>

      {/* the brainsets, by modality */}
      <div className="mt-12 grid grid-cols-1 gap-4 md:grid-cols-3">
        {BRAINSET_GROUPS.map((g, gi) => (
          <Reveal
            key={g.name}
            delay={gi * 90}
            className={gi === 0 ? "md:col-span-3" : ""}
          >
            <div
              className="h-full rounded-2xl border bg-white/[0.02] p-5"
              style={{ borderColor: "rgba(255,255,255,0.1)" }}
            >
              <div className="flex items-baseline justify-between gap-3">
                <div
                  className="text-xl font-semibold"
                  style={{ color: g.color }}
                >
                  {g.name}
                </div>
                <div className="text-sm text-gray-400">{g.detail}</div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {g.brainsets.map((b) => (
                  <div
                    key={b.id}
                    className="flex max-w-full items-center gap-2 rounded-md border px-2.5 py-1 font-mono text-xs"
                    style={{
                      borderColor: `color-mix(in srgb, ${g.color} 35%, transparent)`,
                      background: `color-mix(in srgb, ${g.color} 7%, transparent)`,
                    }}
                  >
                    <span className="truncate text-gray-100">{b.id}</span>
                    {b.benchmark && (
                      <span className="flex shrink-0 items-center gap-1 font-sans text-[11px] font-semibold text-amber-300">
                        <i className="fa-solid fa-trophy" aria-hidden></i>
                        {b.benchmark}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </Reveal>
        ))}
      </div>
      <Reveal>
        <div className="mt-5 flex items-start gap-2 text-gray-300 sm:items-center">
          <i
            className="fa-solid fa-trophy mt-1 text-amber-300 sm:mt-0"
            aria-hidden
          ></i>
          <span>
            Benchmarks out of the box:{" "}
            <span className="font-semibold text-amber-300">
              Neural Latents Benchmark, FALCON, Neuroprobe
            </span>
          </span>
        </div>
      </Reveal>
    </Section>
  );
}

export default Brainsets;
