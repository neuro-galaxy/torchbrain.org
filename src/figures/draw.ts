// Small helpers for drawing data into SVG paths, crisply and only from the
// samples that `Data.slice(start, end)` would keep.

import { lowerBound, type Interval } from "../lib/synth";

export const MONO = "'JetBrains Mono', ui-monospace, monospace";
export const SANS = "Inter, ui-sans-serif, system-ui, sans-serif";

/** Snap an x coordinate to the middle of a CSS pixel, for 1px strokes. */
export function crisp(x: number): number {
  return Math.round(x - 0.5) + 0.5;
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Spike ticks for the events in [t0, t1), one row per unit.
 * `rows` maps a unit index to its row (or -1 to skip it).
 */
export function spikeTicks(
  times: Float64Array,
  units: Uint16Array,
  t0: number,
  t1: number,
  area: Box,
  numRows: number,
  rowOf: (unit: number) => number = (u) => u,
  tickFrac = 0.78,
): string {
  const i0 = lowerBound(times, t0);
  const i1 = lowerBound(times, t1);
  const rowH = area.h / numRows;
  const tickH = rowH * tickFrac;
  const sx = area.w / (t1 - t0);
  let d = "";
  for (let i = i0; i < i1; i++) {
    const r = rowOf(units[i]);
    if (r < 0 || r >= numRows) continue;
    const x = crisp(area.x + (times[i] - t0) * sx);
    const y = area.y + r * rowH + (rowH - tickH) / 2;
    d += `M${x} ${y.toFixed(1)}v${tickH.toFixed(1)}`;
  }
  return d;
}

/**
 * A regular signal's samples in [t0, t1), as a polyline. When there are more
 * samples than pixels, draws the per-pixel min/max envelope instead.
 * `values` are roughly in [-1, 1]; `amp` is the half-height in px.
 */
export function tracePath(
  values: Float32Array,
  rate: number,
  t0: number,
  t1: number,
  x0: number,
  w: number,
  yMid: number,
  amp: number,
): string {
  const i0 = Math.max(0, Math.ceil(t0 * rate - 1e-9));
  const i1 = Math.min(values.length, Math.ceil(t1 * rate - 1e-9));
  const n = i1 - i0;
  if (n <= 1) return "";
  const sx = w / (t1 - t0);
  const y = (v: number) => (yMid - v * amp).toFixed(1);

  if (n <= w * 1.25) {
    let d = "";
    for (let i = i0; i < i1; i++) {
      const x = x0 + (i / rate - t0) * sx;
      d += `${i === i0 ? "M" : "L"}${x.toFixed(1)} ${y(values[i])}`;
    }
    return d;
  }

  // Envelope, one column per pixel.
  let d = "";
  const cols = Math.max(1, Math.floor(w));
  for (let c = 0; c < cols; c++) {
    const a = i0 + Math.floor((c / cols) * n);
    const b = Math.max(a + 1, i0 + Math.floor(((c + 1) / cols) * n));
    let lo = Infinity;
    let hi = -Infinity;
    for (let i = a; i < b && i < i1; i++) {
      if (values[i] < lo) lo = values[i];
      if (values[i] > hi) hi = values[i];
    }
    const x = (x0 + c + 0.5).toFixed(1);
    d += `${c === 0 ? "M" : "L"}${x} ${y(hi)}L${x} ${y(lo)}`;
  }
  return d;
}

/** Intervals overlapping [t0, t1), as `Interval.slice` keeps them (unclipped). */
export function overlapping(
  intervals: Interval[],
  t0: number,
  t1: number,
): Interval[] {
  return intervals.filter((iv) => iv.end > t0 && iv.start < t1);
}

/** Ease in and out (cubic). */
export function ease(u: number): number {
  const x = Math.min(1, Math.max(0, u));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function clamp(x: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, x));
}

export function lerp(a: number, b: number, u: number): number {
  return a + (b - a) * u;
}
