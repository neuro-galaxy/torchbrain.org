// Synthetic neural recordings for the landing page visuals. They are made to
// look plausible (tuned spiking, beta suppression during reaches, calcium
// transients, sleep spindles), but they are not real data.

import { gaussian, mulberry32, uniform, valueNoise } from "./random";

export interface Interval {
  start: number;
  end: number;
}

/* -------------------------------------------------------------------------- */
/* Counting helpers (mirror what `Data.slice(start, end)` keeps)              */
/* -------------------------------------------------------------------------- */

/** Index of the first element >= x in a sorted array. */
export function lowerBound(arr: ArrayLike<number>, x: number): number {
  let lo = 0;
  let hi = arr.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (arr[mid] < x) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** Number of events in [a, b). */
export function countEvents(times: ArrayLike<number>, a: number, b: number) {
  return Math.max(0, lowerBound(times, b) - lowerBound(times, a));
}

/** Number of samples of a regular signal (starting at t=0) in [a, b). */
export function countSamples(
  rate: number,
  numSamples: number,
  a: number,
  b: number,
) {
  const lo = Math.min(numSamples, Math.max(0, Math.ceil(a * rate - 1e-9)));
  const hi = Math.min(numSamples, Math.max(0, Math.ceil(b * rate - 1e-9)));
  return Math.max(0, hi - lo);
}

/** Number of intervals overlapping [a, b). */
export function countIntervals(intervals: Interval[], a: number, b: number) {
  return intervals.filter((iv) => iv.start < b && iv.end > a).length;
}

/* -------------------------------------------------------------------------- */
/* A center-out reaching session: spikes, LFP, hand velocity and trials       */
/* -------------------------------------------------------------------------- */

export interface ReachRecording {
  duration: number;
  numUnits: number;
  spikeTimes: Float64Array; // sorted
  spikeUnits: Uint16Array; // aligned with spikeTimes
  lfpRate: number;
  lfp: Float32Array[]; // one array per channel, roughly in [-1, 1]
  handRate: number;
  handVel: [Float32Array, Float32Array]; // vx, vy, roughly in [-1, 1]
  trials: Interval[];
}

export function makeReachRecording(
  seed: number,
  duration: number,
  numUnits = 36,
  lfpChannels = 3,
): ReachRecording {
  const rng = mulberry32(seed);

  // Trials, each with an outward reach to one of 8 targets and a smaller
  // return movement.
  const trials: Interval[] = [];
  const moves: { center: number; width: number; angle: number; amp: number }[] =
    [];
  let t = uniform(rng, 0.3, 0.5);
  for (;;) {
    const len = uniform(rng, 1.15, 1.6);
    if (t + len > duration - 0.15) break;
    trials.push({ start: t, end: t + len });
    const angle = Math.floor(rng() * 8) * (Math.PI / 4);
    const center = t + uniform(rng, 0.5, 0.7);
    moves.push({
      center,
      width: uniform(rng, 0.08, 0.11),
      angle,
      amp: uniform(rng, 0.85, 1),
    });
    moves.push({
      center: center + uniform(rng, 0.42, 0.5),
      width: 0.1,
      angle: angle + Math.PI,
      amp: uniform(rng, 0.4, 0.55),
    });
    t += len + uniform(rng, 0.25, 0.6);
  }

  // Hand velocity on a 1ms grid.
  const dt = 0.001;
  const n = Math.round(duration / dt);
  const vx = new Float32Array(n);
  const vy = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const ti = i * dt;
    for (const m of moves) {
      const z = (ti - m.center) / m.width;
      if (z < -5 || z > 5) continue;
      const b = m.amp * Math.exp(-0.5 * z * z);
      vx[i] += b * Math.cos(m.angle);
      vy[i] += b * Math.sin(m.angle);
    }
  }

  // Cosine-tuned units that lead the movement by ~80ms.
  const lag = Math.round(0.08 / dt);
  const events: [number, number][] = [];
  for (let u = 0; u < numUnits; u++) {
    const pref = (2 * Math.PI * u) / numUnits + uniform(rng, -0.15, 0.15);
    const cx = Math.cos(pref);
    const cy = Math.sin(pref);
    const base = uniform(rng, 1.5, 6);
    const gain = uniform(rng, 40, 90);
    let refractory = 0;
    for (let i = 0; i < n; i++) {
      if (refractory > 0) {
        refractory--;
        continue;
      }
      const j = Math.min(n - 1, i + lag);
      const proj = Math.max(0, vx[j] * cx + vy[j] * cy);
      const speed = Math.hypot(vx[j], vy[j]);
      const drift = 1 + 0.35 * valueNoise(i * dt * 0.6, u + 101);
      const rate = base * drift + gain * Math.pow(proj, 1.4) + 6 * speed;
      if (rng() < rate * dt) {
        events.push([(i + rng()) * dt, u]);
        refractory = 2;
      }
    }
  }
  events.sort((a, b) => a[0] - b[0]);
  const spikeTimes = new Float64Array(events.length);
  const spikeUnits = new Uint16Array(events.length);
  events.forEach(([time, unit], k) => {
    spikeTimes[k] = time;
    spikeUnits[k] = unit;
  });

  // LFP: beta oscillations that are suppressed around movements, plus slower
  // rhythms and 1/f-like noise.
  const lfpRate = 250;
  const nl = Math.round(duration * lfpRate);
  const lfp: Float32Array[] = [];
  for (let ch = 0; ch < lfpChannels; ch++) {
    const x = new Float32Array(nl);
    const f = 17 + ch * 2.2 + uniform(rng, -0.5, 0.5);
    const ph = rng() * 2 * Math.PI;
    const ph2 = rng() * 2 * Math.PI;
    let ar = 0;
    let maxAbs = 1e-6;
    for (let i = 0; i < nl; i++) {
      const ti = i / lfpRate;
      const j = Math.min(n - 1, Math.round((ti + 0.1) / dt));
      const speed = Math.hypot(vx[j], vy[j]);
      const env = 1 - 0.8 * Math.min(1, speed * 1.4);
      ar = 0.97 * ar + 0.22 * gaussian(rng);
      x[i] =
        0.8 *
          env *
          Math.sin(
            2 * Math.PI * f * ti + ph + 0.5 * valueNoise(ti * 2, ch + 11),
          ) +
        0.2 * Math.sin(2 * Math.PI * 6.5 * ti + ph2) +
        0.45 * ar;
      maxAbs = Math.max(maxAbs, Math.abs(x[i]));
    }
    for (let i = 0; i < nl; i++) x[i] /= maxAbs;
    lfp.push(x);
  }

  // Hand velocity at 100Hz.
  const handRate = 100;
  const nh = Math.round(duration * handRate);
  const hvx = new Float32Array(nh);
  const hvy = new Float32Array(nh);
  for (let i = 0; i < nh; i++) {
    const j = Math.min(n - 1, Math.round(i / handRate / dt));
    hvx[i] = vx[j] + 0.015 * gaussian(rng);
    hvy[i] = vy[j] + 0.015 * gaussian(rng);
  }

  return {
    duration,
    numUnits,
    spikeTimes,
    spikeUnits,
    lfpRate,
    lfp,
    handRate,
    handVel: [hvx, hvy],
    trials,
  };
}

/* -------------------------------------------------------------------------- */
/* Small sessions of different modalities, for the multi-dataset visual       */
/* -------------------------------------------------------------------------- */

export type Modality = "spikes" | "calcium" | "eeg";

export interface Session {
  modality: Modality;
  duration: number;
  rows: number;
  // spikes: per-row sorted spike times
  spikes?: Float64Array[];
  // calcium / eeg: per-row traces in [0, 1], sampled at `rate`
  rate?: number;
  traces?: Float32Array[];
}

export function makeSession(
  modality: Modality,
  seed: number,
  duration = 60,
): Session {
  const rng = mulberry32(seed);

  if (modality === "spikes") {
    const rows = 10;
    const dt = 0.002;
    const n = Math.round(duration / dt);
    const spikes: Float64Array[] = [];
    for (let u = 0; u < rows; u++) {
      const base = uniform(rng, 4, 14);
      const out: number[] = [];
      for (let i = 0; i < n; i++) {
        const ti = i * dt;
        const burst = Math.max(0, valueNoise(ti * 1.4, seed * 31 + u));
        const rate = base * (0.4 + 3.2 * burst * burst);
        if (rng() < rate * dt) out.push((i + rng()) * dt);
      }
      spikes.push(Float64Array.from(out));
    }
    return { modality, duration, rows, spikes };
  }

  if (modality === "calcium") {
    const rows = 5;
    const rate = 30;
    const n = Math.round(duration * rate);
    const traces: Float32Array[] = [];
    for (let c = 0; c < rows; c++) {
      const x = new Float32Array(n);
      // Poisson calcium events, each a fast rise and a slow decay.
      let te = uniform(rng, 0, 3);
      while (te < duration) {
        const amp = uniform(rng, 0.5, 1);
        const i0 = Math.floor(te * rate);
        for (let i = i0; i < Math.min(n, i0 + rate * 5); i++) {
          const s = i / rate - te;
          if (s < 0) continue;
          x[i] += amp * (1 - Math.exp(-s / 0.07)) * Math.exp(-s / 0.85);
        }
        te += -Math.log(1 - rng()) / uniform(rng, 0.15, 0.35);
      }
      let max = 1e-6;
      for (let i = 0; i < n; i++) {
        x[i] += 0.03 * gaussian(rng);
        max = Math.max(max, x[i]);
      }
      for (let i = 0; i < n; i++) x[i] = Math.max(0, x[i] / max);
      traces.push(x);
    }
    return { modality, duration, rows, rate, traces };
  }

  // EEG during sleep: slow waves, alpha, and occasional spindles.
  const rows = 4;
  const rate = 100;
  const n = Math.round(duration * rate);
  const spindles: number[] = [];
  for (let ts = uniform(rng, 0, 4); ts < duration; ts += uniform(rng, 3, 7)) {
    spindles.push(ts);
  }
  const traces: Float32Array[] = [];
  for (let c = 0; c < rows; c++) {
    const x = new Float32Array(n);
    const ph = rng() * 2 * Math.PI;
    let ar = 0;
    let lo = Infinity;
    let hi = -Infinity;
    for (let i = 0; i < n; i++) {
      const ti = i / rate;
      let spindle = 0;
      for (const ts of spindles) {
        const z = (ti - ts) / 0.35;
        if (z > -4 && z < 4) spindle += Math.exp(-0.5 * z * z);
      }
      ar = 0.9 * ar + 0.3 * gaussian(rng);
      x[i] =
        0.9 * valueNoise(ti * 1.6, seed * 17 + c) +
        0.25 * Math.sin(2 * Math.PI * 9.5 * ti + ph) +
        0.55 * spindle * Math.sin(2 * Math.PI * 13 * ti + ph) +
        0.25 * ar;
      lo = Math.min(lo, x[i]);
      hi = Math.max(hi, x[i]);
    }
    for (let i = 0; i < n; i++) x[i] = (x[i] - lo) / (hi - lo);
    traces.push(x);
  }
  return { modality, duration, rows, rate, traces };
}

/** SVG polyline points for a trace window, in a [0, w] x [0, h] box. */
export function tracePoints(
  trace: Float32Array,
  rate: number,
  start: number,
  end: number,
  w: number,
  y0: number,
  h: number,
  maxPoints = 90,
): string {
  const i0 = Math.max(0, Math.floor(start * rate));
  const i1 = Math.min(trace.length - 1, Math.ceil(end * rate));
  const step = Math.max(1, Math.floor((i1 - i0) / maxPoints));
  const pts: string[] = [];
  for (let i = i0; i <= i1; i += step) {
    const x = ((i / rate - start) / (end - start)) * w;
    const y = y0 + h - trace[i] * h;
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return pts.join(" ");
}
