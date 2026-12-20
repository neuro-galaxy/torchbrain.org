import { useMemo, useRef, useState } from "react";
import { BRAINSET_GROUPS, PERICH_SESSIONS } from "../lib/content";
import { useInterval, useShouldAnimate } from "../lib/hooks";
import { mulberry32, uniform } from "../lib/random";
import { useCompact } from "./useCompact";

/* An animated `brainsets prepare` run, ported from the previous site. The
   stages and header lines are what the perich pipeline prints. */

const BRAINSET = "perich_miller_population_2018";
const COMMAND = `brainsets prepare ${BRAINSET}`;
const CORES = 4;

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

const TYPE_MS = 24;
const TYPED_AT = 300 + COMMAND.length * TYPE_MS;
const HEADER_AT = [200, 320, 440, 640, 1300].map((t) => TYPED_AT + t);
const SIM_AT = HEADER_AT[HEADER_AT.length - 1] + 400;
const SPEED = 2.2; // simulated ms per real ms

interface Item {
  id: string;
  start: number;
  bounds: number[];
}

function makeSchedule() {
  const rng = mulberry32(111);
  const free = new Array(CORES).fill(0);
  const items: Item[] = PERICH_SESSIONS.map((id) => {
    const w = free.indexOf(Math.min(...free));
    const start = free[w] + uniform(rng, 10, 60);
    let t = start;
    const bounds = STAGES.map(([, lo, hi]) => (t += uniform(rng, lo, hi)));
    free[w] = t;
    return { id, start, bounds };
  });
  return { items, end: Math.max(...free) };
}

function statusAt(item: Item, t: number): string | null {
  if (t < item.start) return null;
  const i = item.bounds.findIndex((b) => t < b);
  return i === -1 ? "DONE" : STAGES[i][0];
}

function Terminal() {
  const compact = useCompact();
  const [viewRef, animate, reduced] = useShouldAnimate<HTMLDivElement>({
    threshold: 0.2,
  });
  const schedule = useMemo(makeSchedule, []);
  const simEnd = SIM_AT + schedule.end / SPEED;
  const loopMs = simEnd + 5000;
  // The first run starts with the command typed and the header printed, so
  // the terminal is never empty when it scrolls into view; later loops type.
  const [clock, setClock] = useState(SIM_AT);
  const clockRef = useRef(SIM_AT);
  useInterval(
    () => {
      clockRef.current =
        clockRef.current + 50 >= loopMs ? 0 : clockRef.current + 50;
      setClock(clockRef.current);
    },
    animate ? 50 : null,
  );

  const t = reduced ? SIM_AT + (schedule.end * 0.35) / SPEED : clock;
  const typed = COMMAND.slice(0, Math.max(0, Math.floor((t - 300) / TYPE_MS)));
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
      className="term"
      style={compact ? { height: 172 } : undefined}
      aria-label={`Terminal: ${COMMAND}`}
    >
      <div>
        <span className="term-prompt">$ </span>
        <span className="term-cmd">{typed}</span>
        {t < TYPED_AT + 200 && <span className="animate-caret">▌</span>}
      </div>
      {header.map((line) => (
        <div key={line} className="term-dim">
          {line}
        </div>
      ))}
      {rows.map((r) => (
        <div key={r.id}>
          <span className="term-dim">{r.id}: </span>
          <span className={r.status === "DOWNLOADING" ? "term-dim" : ""}>
            {r.status}
          </span>
        </div>
      ))}
      {running && (
        <div className="term-summary">
          Summary:{" "}
          {[...summary.entries()]
            .map(([status, n]) => `${n} ${status}`)
            .join(" | ")}
        </div>
      )}
      {finished && (
        <div>
          <span className="term-prompt">$ </span>
          <span className="animate-caret">▌</span>
        </div>
      )}
    </div>
  );
}

export function PrepareFig() {
  const spiking = BRAINSET_GROUPS[0];
  const rest = BRAINSET_GROUPS.slice(1);
  const group = (g: (typeof BRAINSET_GROUPS)[number]) => (
    <div key={g.name} className="bs-group">
      <div className="bs-head">
        <span
          className="bs-swatch"
          style={{
            background:
              g.name === "Spiking" ? "var(--irregular)" : "var(--regular)",
          }}
        />
        {g.name}
        <span className="bs-detail">{g.detail}</span>
      </div>
      <ul>
        {g.brainsets.map((b) => (
          <li key={b.id}>
            <span>{b.id}</span>
            {b.benchmark && <span className="bs-bench">{b.benchmark}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
  return (
    <div>
      <Terminal />
      <div className="bs-grid">
        <div>{group(spiking)}</div>
        <div>{rest.map(group)}</div>
      </div>
    </div>
  );
}
