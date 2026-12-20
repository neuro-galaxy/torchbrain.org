// An animated `brainsets prepare` run (adapted from the earlier site). The
// status lines are the ones this brainset's pipeline prints.

import { useMemo, useRef, useState } from "react";
import { PERICH_SESSIONS } from "../lib/content";
import { useInterval, useShouldAnimate } from "../lib/hooks";
import { mulberry32, uniform } from "../lib/random";

const BRAINSET = "perich_miller_population_2018";
export const PREPARE_COMMAND = `brainsets prepare ${BRAINSET} --cores 8`;
const CORES = 8;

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
const TYPED_AT = 500 + PREPARE_COMMAND.length * TYPE_MS;
const HEADER_AT = [300, 450, 600, 850, 1750].map((t) => TYPED_AT + t);
const SIM_AT = HEADER_AT[HEADER_AT.length - 1] + 350;
const SPEED = 1.5;

interface Schedule {
  id: string;
  start: number;
  bounds: number[];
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

// The terminal is the page's one dark inset, with its own neutral tones (the
// page's colors mean data types).
const T_INK = "text-[#e6e8eb]";
const T_INK2 = "text-[#9ba1a9]";
const T_INK3 = "text-[#6b727c]";

function statusClass(status: string) {
  if (status === "DONE") return "text-[#fb923c]";
  if (status === "DOWNLOADING") return T_INK3;
  return T_INK;
}

function Terminal() {
  const [viewRef, animate, reduced] = useShouldAnimate<HTMLDivElement>({
    threshold: 0.3,
  });
  const schedule = useMemo(makeSchedule, []);
  const simEnd = SIM_AT + schedule.end / SPEED;
  const loopMs = simEnd + 4500;

  // The first run starts with the command already typed, so the panel is
  // never empty when it scrolls into view; later loops type it out.
  const [clock, setClock] = useState(SIM_AT - 300);
  const clockRef = useRef(SIM_AT - 300);
  useInterval(
    () => {
      clockRef.current =
        clockRef.current + 50 >= loopMs ? 0 : clockRef.current + 50;
      setClock(clockRef.current);
    },
    animate ? 50 : null,
  );

  const t = reduced ? SIM_AT + (schedule.end * 0.4) / SPEED : clock;
  const typed = PREPARE_COMMAND.slice(
    0,
    Math.max(0, Math.floor((t - 500) / TYPE_MS)),
  );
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
    <div ref={viewRef} className="overflow-hidden rounded-lg bg-[#111318]">
      <pre
        className={`h-[400px] overflow-hidden px-4 py-3.5 font-mono text-[10.5px] leading-[17px] whitespace-pre-wrap ${T_INK2} [overflow-wrap:anywhere] sm:h-[360px] sm:text-[12px] sm:leading-[20px] sm:whitespace-pre max-sm:[&>div]:pl-[2ch] max-sm:[&>div]:-indent-[2ch]`}
        aria-label={`Terminal running: ${PREPARE_COMMAND}`}
      >
        <div className={T_INK}>
          <span className={`${T_INK3} select-none`}>$ </span>
          {typed}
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
          <div className={T_INK}>
            <span className={`${T_INK3} select-none`}>$ </span>
            <span className="animate-caret">▌</span>
          </div>
        )}
      </pre>
    </div>
  );
}

export default Terminal;
