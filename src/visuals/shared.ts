// Data shared by the sampler, batch and loop figures: one epoch of the
// sampler over the three recordings, and the batches it makes.

import { mulberry32, shuffle } from "../lib/random";
import { randomFixedWindows } from "../lib/samplers";
import { countEvents, type Interval } from "../lib/synth";
import { LANES } from "../lib/world";
import { INK, rgba } from "./draw";

export const BATCH_SIZE = 32; // batch_size in train.py
const BATCHES = 4; // an epoch has 130 windows

export interface Emitted extends Interval {
  lane: number;
}

/** One epoch of RandomFixedWindowSampler over the three lanes' train splits. */
export function epochWindows(epoch: number): Emitted[] {
  const rng = mulberry32(1000 + epoch);
  const all: Emitted[] = [];
  LANES().forEach((lane, i) => {
    for (const w of randomFixedWindows(lane.train, 1.0, rng))
      all.push({ ...w, lane: i });
  });
  return shuffle(all, rng);
}

const cache = new Map<number, Emitted[]>();
export function epochCached(e: number) {
  if (!cache.has(e)) cache.set(e, epochWindows(e));
  return cache.get(e)!;
}

/** Spike counts of the batches of epoch 1, from the sampler figure. */
export const counts = (() => {
  let cached: number[][] | null = null;
  return () => {
    if (cached) return cached;
    const lanes = LANES();
    const wins = epochWindows(0);
    cached = Array.from({ length: BATCHES }, (_, b) =>
      wins
        .slice(b * BATCH_SIZE, (b + 1) * BATCH_SIZE)
        .map((w) =>
          lanes[w.lane].spikes.reduce(
            (n, s) => n + countEvents(s, w.start, w.end),
            0,
          ),
        ),
    );
    return cached;
  };
})();

export function hatch(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  if (w <= 0) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.strokeStyle = rgba(INK.text, 0.22);
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let k = Math.floor(x / 5) * 5 - h; k < x + w; k += 5) {
    ctx.moveTo(k, y + h);
    ctx.lineTo(k + h, y);
  }
  ctx.stroke();
  ctx.restore();
}
