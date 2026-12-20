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

/**
 * The `spike_units` of each sample in the batches of epoch 1 (the windows
 * of the sampler figure): unit index of every spike, in time order, as a
 * fraction of the recording's number of units.
 */
export const tokens = (() => {
  let cached: Float32Array[][] | null = null;
  return () => {
    if (cached) return cached;
    const lanes = LANES();
    const wins = epochWindows(0);
    cached = Array.from({ length: BATCHES }, (_, b) =>
      wins.slice(b * BATCH_SIZE, (b + 1) * BATCH_SIZE).map((w) => {
        const lane = lanes[w.lane];
        const ev: [number, number][] = [];
        lane.spikes.forEach((s, u) => {
          for (const t of s) if (t >= w.start && t < w.end) ev.push([t, u]);
        });
        ev.sort((p, q) => p[0] - q[0]);
        return Float32Array.from(ev, ([, u]) => u / Math.max(1, lane.rows - 1));
      }),
    );
    return cached;
  };
})();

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

/** One sample's tokens as a row of ticks, shaded by unit index. */
export function drawTokens(
  ctx: CanvasRenderingContext2D,
  units: Float32Array,
  x: number,
  y: number,
  pxPerToken: number,
  h: number,
) {
  const d = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.max(1 / d, Math.min(pxPerToken * 0.7, 2));
  for (let j = 0; j < units.length; j++) {
    ctx.fillStyle = rgba(INK.irregular, 0.35 + 0.65 * units[j]);
    ctx.fillRect(Math.round((x + j * pxPerToken) * d) / d, y, w, h);
  }
}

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
