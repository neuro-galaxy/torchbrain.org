// Ports of the window logic of torch_brain's samplers (single recording), so
// the animation shows what the real samplers would emit.
// See torch_brain/samplers/*.py.

import { shuffle, type Rng } from "./random";
import type { Interval } from "./synth";

/** RandomFixedWindowSampler: tile each interval from a random offset, then shuffle. */
export function randomFixedWindows(
  intervals: Interval[],
  windowLength: number,
  rng: Rng,
): Interval[] {
  const L = windowLength;
  const out: Interval[] = [];
  for (const { start, end } of intervals) {
    if (end - start < L) continue; // drop_short
    const left = rng() * L;
    const windows: Interval[] = [];
    for (let t = start + left; t + L <= end + 1e-9; t += L) {
      windows.push({ start: t, end: t + L });
    }
    const right =
      windows.length > 0
        ? end - windows[windows.length - 1].end
        : end - start - left;
    // If there is one more window's worth of data, add it at the larger edge.
    if (right + left >= L) {
      windows.push(
        right > left ? { start: end - L, end } : { start, end: start + L },
      );
    }
    out.push(...windows);
  }
  return shuffle(out, rng);
}

/** SequentialFixedWindowSampler: tile each interval in order (step = window). */
export function sequentialFixedWindows(
  intervals: Interval[],
  windowLength: number,
): Interval[] {
  const L = windowLength;
  const out: Interval[] = [];
  for (const { start, end } of intervals) {
    if (end - start < L) continue;
    let last = start;
    for (let t = start; t + L <= end + 1e-9; t += L) {
      out.push({ start: t, end: t + L });
      last = t + L;
    }
    // Make sure the entire interval is covered.
    if (last < end - 1e-9) out.push({ start: end - L, end });
  }
  return out;
}

/** TrialSampler: one sample per trial, optionally shuffled. */
export function trialWindows(
  trials: Interval[],
  rng: Rng,
  doShuffle = true,
): Interval[] {
  const out = trials.map((t) => ({ ...t }));
  return doShuffle ? shuffle(out, rng) : out;
}
