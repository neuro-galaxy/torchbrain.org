// The one synthetic world every figure on the page is drawn from: a reaching
// session from "perich", plus the recordings of the three datasets that
// train.py nests together. Synthetic data, for illustration only.

import {
  CHURCHLAND_SESSIONS,
  ODOHERTY_SESSIONS,
  PERICH_SESSIONS,
} from "./content";
import { mulberry32, uniform } from "./random";
import {
  makeReachRecording,
  makeSession,
  type Interval,
  type ReachRecording,
} from "./synth";

function once<T>(f: () => T): () => T {
  let v: T | undefined;
  return () => (v ??= f());
}

/** The recording shown in stations 2 and 3 (and the first sampler lane). */
export const recording = once<ReachRecording>(() =>
  makeReachRecording(20131003, 60, 24, 2),
);

export const RECORDING_ID = "perich/c_20131003_center_out_reaching";

/* -------------------------------------------------------------------------- */
/* The three datasets of train.py, as NestedDataset sees them                 */
/* -------------------------------------------------------------------------- */

export interface WallRecording {
  length: number; // fraction of the column width (illustrative)
  ticks: Float32Array; // spike positions along the band, in [0, 1)
}

export interface WallGroup {
  name: string; // key in the `datasets` dict
  cls: string;
  count: number; // sessions in the dataset (from its docstring)
  recordings: WallRecording[];
  // real recording ids, at their position in the group where known
  known: { index: number; id: string }[];
}

function wallRecordings(n: number, seed: number, lo: number, hi: number) {
  const rng = mulberry32(seed);
  return Array.from({ length: n }, () => {
    const length = uniform(rng, lo, hi);
    const density = uniform(rng, 0.12, 0.4); // ticks per px at full width
    const k = Math.round(density * 240 * length);
    const ticks = Float32Array.from({ length: k }, () => rng()).sort();
    return { length, ticks };
  });
}

export const WALL = once<WallGroup[]>(() => {
  // `dataset.recording_ids` is sorted, so the groups come out in this order.
  return [
    {
      name: "churchland",
      cls: "ChurchlandShenoyNeural2012",
      count: 10,
      recordings: wallRecordings(10, 1, 0.6, 1),
      // positions of these three among the ten are not known; any will do
      known: [
        { index: 0, id: CHURCHLAND_SESSIONS[0] },
        { index: 5, id: CHURCHLAND_SESSIONS[1] },
        { index: 6, id: CHURCHLAND_SESSIONS[2] },
      ],
    },
    {
      name: "odoherty",
      cls: "OdohertySabesNonhuman2017",
      count: ODOHERTY_SESSIONS.length,
      recordings: wallRecordings(ODOHERTY_SESSIONS.length, 2, 0.3, 0.75),
      known: [0, 14, 29, 37, 44].map((index) => ({
        index,
        id: ODOHERTY_SESSIONS[index],
      })),
    },
    {
      name: "perich",
      cls: "PerichMillerPopulation2018",
      count: PERICH_SESSIONS.length,
      recordings: wallRecordings(PERICH_SESSIONS.length, 3, 0.3, 0.9),
      known: [0, 23, 41, 77, 96].map((index) => ({
        index,
        id: PERICH_SESSIONS[index],
      })),
    },
  ];
});

/* -------------------------------------------------------------------------- */
/* Three recordings, one per dataset, for the sampler and the batch           */
/* -------------------------------------------------------------------------- */

export interface Lane {
  id: string;
  duration: number;
  rows: number;
  spikes: Float64Array[]; // per unit, sorted
  train: Interval[];
  valid: Interval[];
  test: Interval[];
}

/** Split [0, duration] into alternating blocks, ~70% train. */
function makeSplits(duration: number, seed: number) {
  const rng = mulberry32(seed);
  const train: Interval[] = [];
  const valid: Interval[] = [];
  const test: Interval[] = [];
  let t = 0;
  let k = 0;
  while (t < duration - 1e-6) {
    const kind = k % 4 === 1 ? valid : k % 4 === 3 ? test : train;
    const len = kind === train ? uniform(rng, 7, 14) : uniform(rng, 3.2, 5.5);
    const end = Math.min(duration, t + len);
    kind.push({ start: t, end });
    t = end;
    k++;
  }
  return { train, valid, test };
}

export const LANES = once<Lane[]>(() => {
  const rec = recording();
  // Unit spike trains of the perich recording.
  const perUnit: number[][] = Array.from({ length: rec.numUnits }, () => []);
  rec.spikeTimes.forEach((t, k) => perUnit[rec.spikeUnits[k]].push(t));
  const perich = perUnit.map((a) => Float64Array.from(a));

  const ch = makeSession("spikes", 70, 44);
  const od = makeSession("spikes", 71, 72);
  return [
    {
      id: RECORDING_ID,
      duration: 60,
      rows: rec.numUnits,
      spikes: perich,
      ...makeSplits(60, 1),
    },
    {
      id: "churchland/nitschke_20090910_maze",
      duration: 44,
      rows: ch.rows,
      spikes: ch.spikes!,
      ...makeSplits(44, 2),
    },
    {
      id: "odoherty/indy_20160407_02",
      duration: 72,
      rows: od.rows,
      spikes: od.spikes!,
      ...makeSplits(72, 3),
    },
  ];
});
