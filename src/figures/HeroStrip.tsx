// The first screen's only visual: a slim strip of a recording, drawn like the
// figures (pastel lanes with firm outlines) and with nothing to read. Spikes,
// an LFP trace, the animal's movement and trial blocks scroll slowly past, as
// if the recording were playing. The signals are synthetic: pure functions of
// time, so nothing is buffered.

import { useEffect, useRef } from "react";
import {
  INK,
  TRACE,
  TRACE_2,
  TRIAL_FILL,
  TRIAL_LINE,
  TYPES,
} from "../lib/colors";
import {
  setupCanvas,
  useAnimationFrame,
  useElementWidth,
  useShouldAnimate,
} from "../lib/hooks";
import { hash2, valueNoise } from "../lib/random";

const PERIOD = 2.6; // seconds between trial starts

interface Trial {
  start: number;
  end: number;
  sign: number;
}

function trial(k: number): Trial {
  const start = k * PERIOD + 0.35 + 0.4 * hash2(k, 1);
  return {
    start,
    end: start + 1.05 + 0.5 * hash2(k, 2),
    sign: hash2(k, 3) < 0.5 ? -1 : 1,
  };
}

/** How strongly the population is driven at time t (0 outside trials). */
function drive(t: number): number {
  const tr = trial(Math.floor(t / PERIOD));
  if (t < tr.start || t > tr.end) return 0;
  const u = (t - tr.start) / (tr.end - tr.start);
  return Math.sin(Math.PI * Math.min(1, u * 1.25)) ** 2;
}

/** Hand velocity (x or y): one smooth reach per trial, in a random direction. */
function velocity(t: number, axis: number): number {
  let v = 0;
  const k = Math.floor(t / PERIOD);
  for (let j = k - 1; j <= k + 1; j++) {
    const tr = trial(j);
    const mid = tr.start + 0.55 * (tr.end - tr.start);
    const angle = 2 * Math.PI * hash2(j, 4);
    const a = axis === 0 ? Math.cos(angle) : Math.sin(angle);
    v += 0.95 * a * Math.exp(-(((t - mid) / 0.2) ** 2));
  }
  return v;
}

function lfp(t: number): number {
  return (
    0.45 * valueNoise(t * 2.5, 11) +
    0.32 * Math.sin(2 * Math.PI * 4.5 * t + 2 * valueNoise(t * 0.5, 12)) +
    0.18 * valueNoise(t * 16, 13) * (0.5 + drive(t))
  );
}

interface Lanes {
  spikes: number;
  lfp: number;
  vel: number;
  trials: number;
  gap: number;
  units: number;
  pxPerSec: number;
}

function lanesFor(w: number): Lanes {
  return w < 640
    ? {
        spikes: 56,
        lfp: 30,
        vel: 26,
        trials: 20,
        gap: 6,
        units: 9,
        pxPerSec: 56,
      }
    : {
        spikes: 78,
        lfp: 38,
        vel: 32,
        trials: 24,
        gap: 8,
        units: 13,
        pxPerSec: 92,
      };
}

function stripHeight(w: number): number {
  const L = lanesFor(w);
  return L.spikes + L.lfp + L.vel + L.trials + 3 * L.gap + 4;
}

function lane(
  ctx: CanvasRenderingContext2D,
  w: number,
  y: number,
  h: number,
  fill: string,
) {
  ctx.beginPath();
  // The ends run past the screen's edges: the recording goes on.
  ctx.roundRect(-20, y + 0.75, w + 40, h - 1.5, 8);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function draw(
  ctx: CanvasRenderingContext2D,
  w: number,
  t0: number,
  dpr: number,
) {
  const L = lanesFor(w);
  const h = stripHeight(w);
  ctx.clearRect(0, 0, w, h);
  const t1 = t0 + w / L.pxPerSec;
  const X = (t: number) => Math.round((t - t0) * L.pxPerSec * dpr) / dpr;

  // spikes
  let y = 2;
  lane(ctx, w, y, L.spikes, TYPES.irregular.fill);
  const pad = 7;
  const rowH = (L.spikes - 2 * pad) / L.units;
  const tickH = Math.max(3, rowH * 0.7);
  const BIN = 0.004;
  ctx.fillStyle = INK;
  for (let u = 0; u < L.units; u++) {
    const base = 1.5 + 3.5 * hash2(u, 90);
    const gain = 22 + 55 * hash2(u, 91);
    const lag = 0.25 * (hash2(u, 92) - 0.5);
    const ry = y + pad + u * rowH + (rowH - tickH) / 2;
    for (let b = Math.floor(t0 / BIN); b < Math.ceil(t1 / BIN); b++) {
      const t = b * BIN;
      const rate = base + gain * drive(t - lag);
      if (hash2(u * 7919 + 13, b) >= rate * BIN) continue;
      ctx.fillRect(X(t + BIN * hash2(u, b + 7)), ry, 1, tickH);
    }
  }
  y += L.spikes + L.gap;

  // traces
  const trace = (
    top: number,
    hgt: number,
    f: (t: number) => number,
    amp: number,
    color = TRACE,
  ) => {
    const mid = top + hgt / 2;
    ctx.beginPath();
    for (let px = 0; px <= w; px += 1) {
      const v = f(t0 + px / L.pxPerSec);
      const py = mid - v * amp;
      if (px === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.2;
    ctx.stroke();
  };
  lane(ctx, w, y, L.lfp, TYPES.regular.fill);
  trace(y, L.lfp, lfp, L.lfp * 0.36);
  y += L.lfp + L.gap;
  lane(ctx, w, y, L.vel, TYPES.regular.fill);
  trace(y, L.vel, (t) => velocity(t, 1), L.vel * 0.34, TRACE_2);
  trace(y, L.vel, (t) => velocity(t, 0), L.vel * 0.34);
  y += L.vel + L.gap;

  // trials
  lane(ctx, w, y, L.trials, TYPES.interval.fill);
  ctx.fillStyle = TRIAL_FILL;
  ctx.strokeStyle = TRIAL_LINE;
  ctx.lineWidth = 1;
  for (let k = Math.floor(t0 / PERIOD) - 1; k <= Math.ceil(t1 / PERIOD); k++) {
    const tr = trial(k);
    const x0 = X(tr.start);
    const x1 = X(tr.end);
    if (x1 < -4 || x0 > w + 4) continue;
    ctx.beginPath();
    ctx.roundRect(x0 + 0.5, y + 5.5, x1 - x0 - 1, L.trials - 11, 3);
    ctx.fill();
    ctx.stroke();
  }
}

function HeroStrip() {
  const [sizeRef, width] = useElementWidth<HTMLDivElement>();
  const [viewRef, animate] = useShouldAnimate<HTMLDivElement>({
    threshold: 0.02,
  });
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const t = useRef(40);
  const h = width ? stripHeight(width) : 0;

  useEffect(() => {
    if (!width || !canvasRef.current) return;
    ctxRef.current = setupCanvas(canvasRef.current, width, h);
    if (ctxRef.current)
      draw(
        ctxRef.current,
        width,
        t.current,
        Math.min(2, devicePixelRatio || 1),
      );
  }, [width, h]);

  useAnimationFrame(
    (dt) => {
      if (!ctxRef.current) return;
      t.current += dt;
      draw(
        ctxRef.current,
        width,
        t.current,
        Math.min(2, devicePixelRatio || 1),
      );
    },
    animate && width > 0,
  );

  return (
    <div ref={viewRef} aria-hidden>
      <div ref={sizeRef} className="w-full" style={{ height: h || 200 }}>
        <canvas ref={canvasRef} className="block" />
      </div>
    </div>
  );
}

export default HeroStrip;
