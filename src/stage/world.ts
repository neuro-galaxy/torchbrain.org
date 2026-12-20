// Everything the stage draws, computed once: one synthetic reaching recording
// (the story's protagonist), a wall of smaller recordings from several
// datasets, the windows the samplers emit, and the batch at the end.

import { BRAINSET_GROUPS, PERICH_SESSIONS } from "../lib/content";
import {
  mulberry32,
  shuffle,
  uniform,
  valueNoise,
  type Rng,
} from "../lib/random";
import { randomFixedWindows } from "../lib/samplers";
import {
  countEvents,
  countIntervals,
  countSamples,
  makeReachRecording,
  type Interval,
  type ReachRecording,
} from "../lib/synth";

export const DURATION = 60; // seconds, the protagonist recording
export const SLICE = { start: 4.0, end: 6.0 };
export const WINDOW_LENGTH = 1.0;
export const RECORDING_ID = PERICH_SESSIONS[0];
/** Longest recording on the wall (seconds); sets the wall's time scale. */
export const MAX_DUR = 72;

// What `data.slice(4.0, 6.0)` holds in the protagonist recording. The data
// is seeded, so these are fixed; the text uses them before the data exists,
// and getWorld() checks them in development.
export const SLICE_COUNTS = { spikes: 550, lfp: 500, hand: 200, trials: 2 };

export type Kind = "irregular" | "regular";

export interface Split {
  start: number;
  end: number;
  name: "train" | "valid" | "test";
}

export interface WallRow {
  group: number;
  kind: Kind;
  duration: number;
  splits: Split[];
  /** Irregular: a few rows of event times. */
  events?: Float32Array[];
  /** Regular: a trace in [0, 1] sampled at `rate`. */
  trace?: Float32Array;
  rate?: number;
  calcium?: boolean;
  /** The protagonist: drawn from the full recording instead. */
  hero?: boolean;
}

export interface WallGroup {
  id: string; // brainset id
  modality: string;
  kind: Kind;
  rows: number[]; // indices into `rows`
  /** Recordings in the full dataset, where its docstring documents it. */
  count?: number;
  /** What the count counts ("recordings" unless the source says otherwise). */
  noun: string;
}

export interface WindowPick {
  row: number;
  start: number;
  end: number;
}

export interface BatchSample extends WindowPick {
  kind: Kind;
  length: number; // tokens after the transform
}

export interface World {
  rec: ReachRecording;
  splits: Split[];
  trainIntervals: Interval[];
  /** RandomFixedWindowSampler on the protagonist, several epochs in a row. */
  recWindows: Interval[];
  groups: WallGroup[];
  rows: WallRow[];
  /** RandomFixedWindowSampler over every row's train split (one long list). */
  wallWindows: WindowPick[];
  batch: BatchSample[];
  batchMax: number;
  sliceCounts: {
    spikes: number;
    lfp: number;
    hand: number;
    trials: number;
  };
}

/* -------------------------------------------------------------------------- */

function splitsFor(duration: number, rng: Rng): Split[] {
  // Train, with one valid and one test block cut out of it.
  const v0 = duration * uniform(rng, 0.42, 0.55);
  const v1 = v0 + duration * 0.1;
  const t0 = duration * uniform(rng, 0.76, 0.82);
  const t1 = t0 + duration * 0.1;
  return [
    { start: 0, end: v0, name: "train" },
    { start: v0, end: v1, name: "valid" },
    { start: v1, end: t0, name: "train" },
    { start: t0, end: t1, name: "test" },
    { start: t1, end: duration, name: "train" },
  ];
}

function poissonRows(
  rng: Rng,
  duration: number,
  rows: number,
  seed: number,
  freq: number,
): Float32Array[] {
  const out: Float32Array[] = [];
  for (let r = 0; r < rows; r++) {
    const base = uniform(rng, 3, 7);
    const peak = base * 5;
    const ev: number[] = [];
    let t = 0;
    for (;;) {
      t += -Math.log(1 - rng()) / peak;
      if (t >= duration) break;
      const b = Math.max(0, valueNoise(t * freq, seed * 7 + r));
      const rate = base * (0.35 + 4.4 * b * b);
      if (rng() < rate / peak) ev.push(t);
    }
    out.push(Float32Array.from(ev));
  }
  return out;
}

function regularTrace(
  rng: Rng,
  duration: number,
  rate: number,
  seed: number,
  calcium: boolean,
): Float32Array {
  const n = Math.round(duration * rate);
  const x = new Float32Array(n);
  if (calcium) {
    let te = uniform(rng, 0, 2);
    while (te < duration) {
      const amp = uniform(rng, 0.4, 1);
      const i0 = Math.floor(te * rate);
      for (let i = i0; i < Math.min(n, i0 + rate * 4); i++) {
        const s = i / rate - te;
        x[i] += amp * (1 - Math.exp(-s / 0.08)) * Math.exp(-s / 0.8);
      }
      te += -Math.log(1 - rng()) / uniform(rng, 0.25, 0.5);
    }
  } else {
    for (let i = 0; i < n; i++) {
      const t = i / rate;
      x[i] =
        0.6 * valueNoise(t * 1.3, seed) +
        0.3 * valueNoise(t * 5.1, seed + 1) +
        0.2 * valueNoise(t * 13, seed + 2);
    }
  }
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < n; i++) {
    lo = Math.min(lo, x[i]);
    hi = Math.max(hi, x[i]);
  }
  for (let i = 0; i < n; i++) x[i] = (x[i] - lo) / (hi - lo || 1);
  return x;
}

// Datasets on the wall, by brainset id, with how many recordings to show.
const WALL: {
  id: string;
  n: number;
  dur: [number, number];
  tex?: number;
  count?: number;
  noun?: string;
}[] = [
  { id: "perich_miller_population_2018", n: 8, dur: [34, 58], count: 111 },
  {
    id: "churchland_shenoy_neural_2012",
    n: 4,
    dur: [40, 60],
    tex: 0.45,
    count: 10,
  },
  {
    id: "odoherty_sabes_nonhuman_2017",
    n: 6,
    dur: [24, 60],
    tex: 1.6,
    count: 47,
  },
  {
    id: "vollan_moser_alternating_2025",
    n: 3,
    dur: [44, 60],
    tex: 0.25,
    count: 51,
  },
  // Sessions listed in the pipeline's session_ids.txt (it may skip some).
  {
    id: "allen_visual_coding_ophys_2016",
    n: 6,
    dur: [36, 60],
    count: 1334,
    noun: "sessions",
  },
  { id: "kochi_visualnaming_ds006914", n: 4, dur: [28, 56] },
  { id: "kemp_sleep_edf_2013", n: 3, dur: [50, 60], count: 197 },
];

function modalityOf(id: string) {
  const g = BRAINSET_GROUPS.find((g) => g.brainsets.some((b) => b.id === id));
  return g ? g.name : "";
}

/* -------------------------------------------------------------------------- */

let cached: World | null = null;

export const hasWorld = () => cached !== null;

export function getWorld(): World {
  if (cached) return cached;
  const rng = mulberry32(2024);

  const rec = makeReachRecording(7, DURATION, 36, 3);
  const splits: Split[] = [
    { start: 0, end: 30, name: "train" },
    { start: 30, end: 36, name: "valid" },
    { start: 36, end: 48, name: "train" },
    { start: 48, end: 54, name: "test" },
    { start: 54, end: 60, name: "train" },
  ];
  const trainIntervals = splits.filter((s) => s.name === "train");

  const recWindows: Interval[] = [];
  const srng = mulberry32(5);
  for (let epoch = 0; epoch < 6; epoch++) {
    recWindows.push(...randomFixedWindows(trainIntervals, WINDOW_LENGTH, srng));
  }

  // The wall.
  const groups: WallGroup[] = [];
  const rows: WallRow[] = [];
  WALL.forEach((spec, gi) => {
    const modality = modalityOf(spec.id);
    const kind: Kind = modality === "Spiking" ? "irregular" : "regular";
    const calcium = modality === "Calcium imaging";
    const group: WallGroup = {
      id: spec.id,
      modality,
      kind,
      rows: [],
      count: spec.count,
      noun: spec.noun ?? "recordings",
    };
    for (let r = 0; r < spec.n; r++) {
      const hero = gi === 0 && r === 0;
      const duration = hero ? DURATION : Math.round(uniform(rng, ...spec.dur));
      const seed = gi * 100 + r;
      const row: WallRow = {
        group: gi,
        kind,
        duration,
        splits: hero ? splits : splitsFor(duration, rng),
        hero,
      };
      if (!hero) {
        if (kind === "irregular")
          row.events = poissonRows(rng, duration, 3, seed, spec.tex ?? 0.9);
        else {
          row.rate = calcium ? 12 : 16;
          row.calcium = calcium;
          row.trace = regularTrace(rng, duration, row.rate, seed, calcium);
        }
      }
      group.rows.push(rows.length);
      rows.push(row);
    }
    groups.push(group);
  });

  // The wall's sampler: windows from every row's train intervals. Interleave
  // the datasets round-robin (in a fresh order each round) so that any couple
  // of seconds of flicker touches every dataset, the small ones included.
  const wrng = mulberry32(9);
  const queues = groups.map((g) => {
    const all: WindowPick[] = [];
    for (const ri of g.rows) {
      const train = rows[ri].splits.filter((s) => s.name === "train");
      for (const w of randomFixedWindows(train, WINDOW_LENGTH, wrng)) {
        all.push({ row: ri, start: w.start, end: w.end });
      }
    }
    return shuffle(all, wrng);
  });
  const wallWindows: WindowPick[] = [];
  for (let round = 0; round < 60; round++) {
    const order = shuffle(
      groups.map((_, gi) => gi),
      wrng,
    );
    for (const gi of order) {
      const q = queues[gi];
      wallWindows.push(q[round % q.length]);
    }
  }

  // The batch shown is the first 8 of 32, all from the spiking datasets
  // (groups 0-3), since the transform shown builds "spike_times".
  const picks: [number, number, number][] = [
    [0, 2, 0.18],
    [1, 1, 0.31],
    [2, 3, 0.62],
    [3, 0, 0.42],
    [0, 5, 0.86],
    [1, 3, 0.66],
    [2, 1, 0.24],
    [3, 2, 0.9],
  ];
  const L = WINDOW_LENGTH;
  const batch: BatchSample[] = picks.map(([g, r, f]) => {
    const ri = groups[g].rows[r];
    const row = rows[ri];
    const train = row.splits.filter((s) => s.name === "train");
    const iv = train.reduce((a, b) =>
      b.end - b.start > a.end - a.start ? b : a,
    );
    const start = iv.start + f * (iv.end - iv.start - L);
    let length: number;
    if (row.events) {
      length = row.events.reduce(
        (n, ev) => n + countEvents(ev, start, start + L),
        0,
      );
      length = Math.max(6, Math.min(26, Math.round(length * 1.4)));
    } else {
      length = row.calcium ? 17 : 11; // cells or channels
    }
    return { row: ri, start, end: start + L, kind: row.kind, length };
  });
  // Order the batch as the windows sit on the wall, so the links from each
  // window to its row never cross.
  batch.sort((a, b) => a.row - b.row || a.start - b.start);
  const batchMax = Math.max(...batch.map((b) => b.length));

  const sliceCounts = {
    spikes: countEvents(rec.spikeTimes, SLICE.start, SLICE.end),
    lfp: countSamples(rec.lfpRate, rec.lfp[0].length, SLICE.start, SLICE.end),
    hand: countSamples(
      rec.handRate,
      rec.handVel[0].length,
      SLICE.start,
      SLICE.end,
    ),
    trials: countIntervals(rec.trials, SLICE.start, SLICE.end),
  };

  if (
    import.meta.env.DEV &&
    JSON.stringify(sliceCounts) !== JSON.stringify(SLICE_COUNTS)
  ) {
    console.warn("SLICE_COUNTS is out of date:", sliceCounts);
  }

  cached = {
    rec,
    splits,
    trainIntervals,
    recWindows,
    groups,
    rows,
    wallWindows,
    batch,
    batchMax,
    sliceCounts,
  };
  return cached;
}
