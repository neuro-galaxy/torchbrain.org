// The recording on the "Why" and slice slides, and the layout of its figure.

import type { TypeKey } from "../lib/colors";
import { mulberry32, uniform, valueNoise } from "../lib/random";
import { makeReachRecording, type ReachRecording } from "../lib/synth";
import type { Box } from "./draw";

export const DURATION = 12; // seconds
export const NUM_UNITS = 6;

export type LaneKey = "spikes" | "lfp" | "hand" | "trials";

export const LANES: {
  key: LaneKey;
  type: TypeKey;
  typeName: string;
  rate?: string;
}[] = [
  { key: "spikes", type: "irregular", typeName: "IrregularTimeSeries" },
  {
    key: "lfp",
    type: "regular",
    typeName: "RegularTimeSeries",
    rate: "250 Hz",
  },
  {
    key: "hand",
    type: "regular",
    typeName: "RegularTimeSeries",
    rate: "100 Hz",
  },
  { key: "trials", type: "interval", typeName: "Interval" },
];

/* -------------------------------------------------------------------------- */
/* The recording                                                              */
/* -------------------------------------------------------------------------- */

/**
 * A synthetic LFP channel of slow waves with a small beta ripple, sampled at
 * 250 Hz. Slow enough to read as a trace over the whole 12 s recording.
 */
function slowLfp(seed: number, rate: number): Float32Array {
  const rng = mulberry32(seed);
  const n = Math.round(DURATION * rate);
  const x = new Float32Array(n);
  const f1 = uniform(rng, 1.2, 1.7);
  const f2 = uniform(rng, 2.8, 3.6);
  const p1 = rng() * 2 * Math.PI;
  const p2 = rng() * 2 * Math.PI;
  let max = 1e-6;
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    x[i] =
      0.55 *
        Math.sin(2 * Math.PI * f1 * t + p1) *
        (0.75 + 0.25 * valueNoise(t * 0.7, seed)) +
      0.3 * Math.sin(2 * Math.PI * f2 * t + p2) +
      0.25 * valueNoise(t * 4, seed + 1) +
      0.08 *
        Math.sin(2 * Math.PI * 18 * t) *
        (0.5 + 0.5 * valueNoise(t, seed + 2)) +
      0.03 * valueNoise(t * 60, seed + 3);
    max = Math.max(max, Math.abs(x[i]));
  }
  for (let i = 0; i < n; i++) x[i] /= max;
  return x;
}

/** The recording on the "Why" and slice slides (the same one on both). */
export function makeSliceRecording(): ReachRecording {
  const rec = makeReachRecording(7, DURATION, NUM_UNITS, 2);
  return { ...rec, lfp: [slowLfp(41, rec.lfpRate), slowLfp(42, rec.lfpRate)] };
}

/* -------------------------------------------------------------------------- */
/* Layout                                                                     */
/* -------------------------------------------------------------------------- */

export interface Lane {
  lane: Box;
  data: Box;
}

export interface Panel {
  box: Box;
  lanes: Lane[];
  axis: number; // y of the time axis
  units?: Lane;
}

export interface Layout {
  wide: boolean; // labels inside the lanes (else on a line above each lane)
  width: number;
  height: number;
  data: Panel;
  sliced?: Panel;
}

/** `size`: 0 phone, 1 laptop, 2 tall laptop. */
function panel(
  W: number,
  y0: number,
  heights: number[],
  wide: boolean,
  labelCol: number,
  titleH: number,
  units: boolean,
): Panel {
  const pad = wide ? 12 : 10;
  const labelRow = wide ? 0 : 18;
  const lanes: Lane[] = [];
  let y = y0 + titleH;
  for (const h of heights) {
    y += labelRow;
    const lane = { x: pad, y, w: W - 2 * pad, h };
    const dx = wide ? labelCol : 10;
    lanes.push({
      lane,
      data: {
        x: pad + dx,
        y: y + 6,
        w: lane.w - dx - (wide ? 14 : 10),
        h: h - 12,
      },
    });
    y += h + 6;
  }
  const axis = y + 4;
  let bottom = axis + 26;
  let unitsLane: Lane | undefined;
  if (units) {
    const lane = { x: pad, y: axis + 32, w: W - 2 * pad, h: 58 };
    unitsLane = {
      lane,
      data: {
        x: pad + (wide ? labelCol : 96),
        y: lane.y + 8,
        w: lane.w - (wide ? labelCol : 96) - 14,
        h: lane.h - 16,
      },
    };
    bottom = lane.y + lane.h + 10;
  }
  return {
    box: { x: 0, y: y0, w: W, h: bottom - y0 },
    lanes,
    axis,
    units: unitsLane,
  };
}

export function computeLayout(
  W: number,
  size: 0 | 1 | 2,
  mode: "whole" | "slice",
): Layout {
  const wide = W >= 520;
  const labelCol = W >= 900 ? 176 : 150;
  if (mode === "whole") {
    const heights = size === 2 ? [56, 46, 42, 32] : [48, 40, 36, 30];
    const data = panel(W, 0, heights, wide, labelCol, 48, true);
    return { wide, width: W, height: data.box.h, data };
  }
  const top =
    size === 2
      ? [52, 42, 38, 32]
      : size === 1
        ? [42, 34, 32, 30]
        : [40, 32, 30, 24];
  const bottom =
    size === 2
      ? [46, 38, 34, 32]
      : size === 1
        ? [38, 32, 30, 30]
        : [36, 30, 28, 24];
  const data = panel(W, 0, top, wide, labelCol, 46, false);
  const gap = size === 0 ? 52 : 56;
  const sliced = panel(W, data.box.h + gap, bottom, wide, labelCol, 44, false);
  return {
    wide,
    width: W,
    height: sliced.box.y + sliced.box.h,
    data,
    sliced,
  };
}

export interface Win {
  a: number;
  b: number;
}

/** Where the window sits on the recording, in px. */
export function windowRect(L: Layout, win: Win) {
  const P = L.data;
  const d0 = P.lanes[0].data;
  const sx = d0.w / DURATION;
  return {
    x0: d0.x + win.a * sx,
    x1: d0.x + win.b * sx,
    top: P.lanes[0].lane.y - (L.wide ? 6 : 24),
    bottom: P.axis + 3,
    sx,
  };
}
