// Draws one window of a recording. The signals are synthetic, and modeled on
// what each dataset recorded.

import { hash2, valueNoise } from "../../lib/random";

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Rows shared by all windows: one trace each, or a few units' spikes. */
const LANES = 5;

type Trace = (u: number, lane: number, seed: number) => number;
type Rate = (u: number, unit: number, units: number, seed: number) => number;

/** Motor cortex: steady units, plus a burst that most of them share. */
const motor: Rate = (u, unit, _, seed) => {
  const tonic = 0.05 + 0.4 * hash2(seed, unit) ** 2;
  const z = (u - 0.2 - 0.6 * hash2(seed, 91)) / 0.13;
  const lag = 0.8 * (hash2(seed + 1, unit) - 0.5);
  const gain = hash2(seed + 2, unit);
  return tonic + 0.75 * gain * Math.exp(-0.5 * (z - lag) ** 2);
};

/** Place cells, passed one after another: bursts on a theta rhythm. */
const place: Rate = (u, unit, n, seed) => {
  const order = hash2(seed, 92) < 0.5 ? unit : n - 1 - unit;
  const center = (order + 0.5 + 1.2 * (hash2(seed, unit) - 0.5)) / n;
  const field = Math.exp(-0.5 * ((u - center) / 0.13) ** 2);
  const theta = 0.5 + 0.5 * Math.cos(2 * Math.PI * (9 * u + hash2(seed, 93)));
  return 0.015 + 0.95 * field * theta ** 2;
};

/** Fluorescence: fast rises and slow decays from a flat baseline. */
const calcium: Trace = (u, lane, seed) => {
  let v = 0.03 * valueNoise(u * 60, seed + lane);
  for (let j = 0; j < 4; j++) {
    const s = seed * 7 + lane * 41 + j;
    if (hash2(s, 1) > 0.55) continue;
    const dt = u - (-0.5 + 1.4 * hash2(s, 2));
    if (dt <= 0) continue;
    const amp = 0.45 + 0.85 * hash2(s, 3);
    v += amp * (1 - Math.exp(-dt / 0.025)) * Math.exp(-dt / 0.24);
  }
  return 1.35 * Math.tanh(v / 1.35) - 0.4;
};

/** Cortical surface: rough, with bursts of a fast rhythm. */
const ieeg: Trace = (u, lane, seed) => {
  const s = seed * 7 + lane * 41;
  const burst = Math.max(0, valueNoise(u * 3.2 + 9, s + 1));
  return (
    0.2 * valueNoise(u * 5, s + 2) +
    0.2 * valueNoise(u * 21, s + 3) +
    0.17 * valueNoise(u * 52, s + 4) +
    0.42 * burst * Math.sin(2 * Math.PI * 19 * u + 6 * hash2(s, 5))
  );
};

/** Scalp, asleep: slow waves that channels share, and a spindle now and then. */
const eeg: Trace = (u, lane, seed) => {
  const s = seed * 7 + lane * 41;
  const gain = 0.45 + 0.25 * hash2(s, 1);
  const z = (u - 0.15 - 0.7 * hash2(seed, 2)) / 0.13;
  const spindle = hash2(seed, 3) < 0.6 ? Math.exp(-0.5 * z * z) : 0;
  return (
    gain * valueNoise(u * 4.5 + 0.06 * lane, seed * 3 + 1) +
    0.12 * valueNoise(u * 6, s + 2) +
    0.05 * valueNoise(u * 34, s + 3) +
    0.2 * spindle * Math.sin(2 * Math.PI * 24 * u)
  );
};

const SPIKES: Record<string, Rate> = { perich: motor, vollan: place };
const TRACES: Record<string, Trace> = {
  allen: calcium,
  kochi: ieeg,
  kemp: eeg,
};

/** `tile`, `pad` and `px` (one CSS pixel) are in device pixels. */
export function drawWindow(
  ctx: CanvasRenderingContext2D,
  dataset: string,
  seed: number,
  tile: Box,
  pad: number,
  color: string,
  px: number,
  weight: number,
) {
  const box = { ...tile, y: tile.y + pad, h: tile.h - 2 * pad };
  const laneH = box.h / LANES;
  ctx.save();
  ctx.beginPath();
  ctx.rect(tile.x, tile.y, tile.w, tile.h);
  ctx.clip();

  const rate = SPIKES[dataset];
  if (rate) {
    ctx.fillStyle = color;
    const n = LANES * (laneH > 24 * px ? 3 : 2);
    const rowH = box.h / n;
    const tickH = Math.max(
      2,
      Math.round(Math.max(0.72 * rowH, rowH - 1.5 * px)),
    );
    // Short ticks are drawn thinner, so that they still look like ticks.
    const tickW = Math.max(1, Math.round(Math.min(weight * px, tickH / 2.6)));
    for (let r = 0; r < n; r++) {
      const y = Math.round(box.y + (r + 0.5) * rowH - tickH / 2);
      for (let x = 0; x + tickW <= box.w; x++) {
        const p = rate(x / box.w, r, n, seed) / (2.5 * px);
        if (hash2(seed * 211 + r, x) > p) continue;
        ctx.fillRect(box.x + x, y, tickW, tickH);
        x += tickW + Math.round(1.5 * px) - 1; // so that ticks never merge
      }
    }
  } else {
    const trace = TRACES[dataset];
    ctx.strokeStyle = color;
    ctx.lineWidth = weight * px;
    ctx.lineJoin = "round";
    for (let r = 0; r < LANES; r++) {
      const mid = box.y + (r + 0.5) * laneH;
      ctx.beginPath();
      for (let x = 0; x <= box.w; x += 0.5 * px)
        ctx.lineTo(box.x + x, mid - trace(x / box.w, r, seed) * laneH);
      ctx.stroke();
    }
  }
  ctx.restore();
}
