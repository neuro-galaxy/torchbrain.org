// The one synthetic world every figure on the page is drawn from: a reaching
// session from "perich", plus the recordings of the three datasets that
// train.py nests together. Synthetic data, for illustration only.

import { PERICH_SESSIONS } from "./content";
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
  makeReachRecording(20131003, 60, 36, 2),
);

export const RECORDING_ID = "perich/c_20131003_center_out_reaching";

/* -------------------------------------------------------------------------- */
/* The three datasets of train.py, as NestedDataset sees them                 */
/* -------------------------------------------------------------------------- */

export interface WallGroup {
  name: string; // key in the `datasets` dict
  cls: string;
  count: number; // sessions in the dataset (from its docstring)
  lengths: number[]; // relative recording lengths, synthetic
  // a few real recording ids, at (made-up) positions in the group
  known: { index: number; id: string }[];
}

export const WALL = once<WallGroup[]>(() => {
  const rng = mulberry32(168);
  const lengths = (n: number, lo: number, hi: number) =>
    Array.from({ length: n }, () => uniform(rng, lo, hi));
  // `dataset.recording_ids` is sorted, so the groups come out in this order.
  return [
    {
      name: "churchland",
      cls: "ChurchlandShenoyNeural2012",
      count: 10,
      lengths: lengths(10, 0.55, 1),
      known: [
        { index: 1, id: "jenkins_20090912_maze" },
        { index: 5, id: "nitschke_20090910_maze" },
        { index: 7, id: "nitschke_20090920_maze" },
      ],
    },
    {
      name: "odoherty",
      cls: "OdohertySabesNonhuman2017",
      count: 47,
      lengths: lengths(47, 0.2, 0.7),
      known: [
        { index: 0, id: "indy_20160407_02" },
        { index: 36, id: "loco_20170210_03" },
      ],
    },
    {
      name: "perich",
      cls: "PerichMillerPopulation2018",
      count: 111,
      lengths: lengths(111, 0.25, 0.85),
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
