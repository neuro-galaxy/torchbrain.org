import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { C, Eyebrow, Lead, More, Slide, Title } from "../components/Section";
import { COLORS } from "../lib/colors";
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
  if (status.includes("DONE")) return "text-[#8fbf96]";
  if (status.includes("FAILED")) return "text-[#e58b80]";
  if (status.includes("DOWNLOADING")) return "text-[#8aa9d6]";
  return "text-[#d6c48a]";
}

function Terminal() {
  const [viewRef, animate, reduced] = useShouldAnimate<HTMLDivElement>({
    threshold: 0.3,
  });
  const schedule = useMemo(makeSchedule, []);
  const simEnd = SIM_AT + schedule.end / SPEED;
  const loopMs = simEnd + 4500;

  // The first run starts with the command already typed and sessions under way.
  const [clock, setClock] = useState(SIM_AT + 2600);
  const clockRef = useRef(SIM_AT + 2600);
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

  // Like a real terminal: keep the latest lines in view.
  const preRef = useRef<HTMLPreElement | null>(null);
  useLayoutEffect(() => {
    const el = preRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  });

  return (
    <div
      ref={viewRef}
      className="flex h-full flex-col overflow-hidden rounded-lg border border-white/[0.08] bg-panel"
    >
      <div className="border-b border-white/[0.06] px-4 py-1.5 font-mono text-[11px] text-gray-500">
        terminal
      </div>
      <pre
        ref={preRef}
        className="h-[340px] overflow-hidden px-4 whitespace-pre-wrap py-3 lg:h-0 lg:min-h-0 lg:flex-1 font-mono text-[11px] leading-5 text-gray-300 tall:text-[12px] tall:leading-[21px]"
        aria-label={`Terminal running: ${COMMAND}`}
      >
        <div>
          <span className="text-gray-500 select-none">$ </span>
          <span className="text-white">{typed.split(" ")[0]}</span>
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

// Data type of each group's main signal: spikes are IrregularTimeSeries, the
// rest are RegularTimeSeries.
const GROUP_COLOR: Record<string, string> = {
  Spiking: COLORS.irregular,
  "Calcium imaging": COLORS.regular,
  iEEG: COLORS.regular,
  EEG: COLORS.regular,
};

function Brainsets() {
  return (
    <Slide id="brainsets" align="top">
      <div className="grid grid-cols-1 gap-x-12 gap-y-4 md:grid-cols-12 md:items-start">
        <div className="md:col-span-6">
          <Eyebrow>brainsets</Eyebrow>
          <Title>{`${NUM_BRAINSETS} public datasets, one command away.`}</Title>
        </div>
        <div className="md:col-span-6">
          <Lead>
            Each pipeline downloads a public dataset from archives such as DANDI
            and OpenNeuro and converts it to the TorchBrain format. It runs in a
            fresh environment built with uv from pinned dependencies, processes
            sessions in parallel with <C>--cores</C>, and comes with a
            ready-to-use <C>Dataset</C> class.
          </Lead>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 items-stretch gap-x-12 gap-y-10 tall:mt-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <Terminal />

        <div>
          <div className="flex flex-col gap-3 tall:gap-5">
            {BRAINSET_GROUPS.map((g) => (
              <div key={g.name}>
                <div className="flex items-baseline gap-2 border-b border-white/[0.1] pb-1 text-sm">
                  <span
                    className="size-2 shrink-0 self-center"
                    style={{ background: GROUP_COLOR[g.name] }}
                    aria-hidden
                  />
                  <span className="font-semibold text-white">{g.name}</span>
                  <span className="text-gray-500">{g.detail}</span>
                </div>
                <ul className="mt-1 font-mono text-xs leading-[18px] text-gray-300 tall:mt-1.5 tall:leading-[19px]">
                  {g.brainsets.map((b) => (
                    <li key={b.id} className="truncate">
                      {b.id}
                      {b.benchmark && (
                        <span className="text-gray-500"> · {b.benchmark}</span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <More href={LINKS.pipelineGuide} className="mt-4 tall:mt-5">
            Read the brainsets guide
          </More>
        </div>
      </div>
    </Slide>
  );
}

export default Brainsets;
