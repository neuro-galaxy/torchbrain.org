import { useCallback, useEffect, useRef } from "react";
import { COLORS, withAlpha } from "../lib/colors";
import {
  setupCanvas,
  useAnimationFrame,
  useElementWidth,
  useShouldAnimate,
} from "../lib/hooks";
import { hash2, valueNoise } from "../lib/random";

// A quiet, endless stream of one synthetic recording: spikes, LFP, hand
// velocity and trials, scrolling right to left like a live acquisition.

const PX_PER_S = 110; // scroll speed and time scale
const PERIOD = 2.3; // seconds between trial starts
const NUM_UNITS = 22;

/** Hand velocity: a reach and a return movement per trial. */
function velocity(t: number): [number, number] {
  const k = Math.floor(t / PERIOD);
  let vx = 0;
  let vy = 0;
  for (let j = k - 1; j <= k + 1; j++) {
    const angle = Math.floor(hash2(j, 3) * 8) * (Math.PI / 4);
    const c = j * PERIOD + 0.95;
    const z1 = (t - c) / 0.13;
    const z2 = (t - c - 0.55) / 0.15;
    const b = Math.exp(-0.5 * z1 * z1) - 0.5 * Math.exp(-0.5 * z2 * z2);
    vx += b * Math.cos(angle);
    vy += b * Math.sin(angle);
  }
  return [vx, vy];
}

/** LFP: slow background with beta bursts that pause during reaches. */
function lfp(t: number, ch: number): number {
  const [vx, vy] = velocity(t);
  const beta = 1 - Math.min(1, 1.4 * Math.hypot(vx, vy));
  return (
    0.55 * valueNoise(t * 2.2, 11 + ch) +
    0.3 * beta * Math.sin(2 * Math.PI * 19 * t + ch * 1.7) +
    0.18 * valueNoise(t * 40, 31 + ch)
  );
}

function layout(h: number) {
  const spikesH = Math.round(h * 0.42);
  const lfpH = Math.round(h * 0.24);
  const velH = Math.round(h * 0.16);
  const gap = Math.round(h * 0.05);
  return {
    spikesH,
    lfpH,
    velH,
    gap,
    trialsH: Math.max(4, h - spikesH - lfpH - velH - 3 * gap),
  };
}

function draw(ctx: CanvasRenderingContext2D, w: number, h: number, t: number) {
  ctx.clearRect(0, 0, w, h);
  const span = w / PX_PER_S;
  const t0 = t - span;
  const x = (time: number) => (time - t0) * PX_PER_S;
  const L = layout(h);
  let y = 0;

  // Spikes: cosine-tuned units, deterministic in time.
  {
    const rowH = L.spikesH / NUM_UNITS;
    const dt = 0.01;
    ctx.fillStyle = COLORS.irregular;
    for (let b = Math.floor(t0 / dt); b <= Math.ceil(t / dt); b++) {
      const [vx, vy] = velocity(b * dt + 0.08);
      const speed = Math.hypot(vx, vy);
      for (let u = 0; u < NUM_UNITS; u++) {
        const pref = (2 * Math.PI * u) / NUM_UNITS;
        const proj = Math.max(0, vx * Math.cos(pref) + vy * Math.sin(pref));
        const rate = 3 + 55 * Math.pow(proj, 1.5) + 4 * speed;
        if (hash2(u * 977 + 1, b) < rate * dt) {
          const ts = (b + hash2(u * 13 + 2, b)) * dt;
          ctx.globalAlpha = 0.7 + 0.3 * hash2(u, 99);
          ctx.fillRect(
            Math.round(x(ts)),
            Math.round(y + u * rowH + 0.5),
            1,
            Math.max(1, Math.round(rowH - 1)),
          );
        }
      }
    }
    ctx.globalAlpha = 1;
    y += L.spikesH + L.gap;
  }

  const trace = (
    f: (ts: number) => number,
    mid: number,
    amp: number,
    rate: number,
    color: string,
  ) => {
    ctx.beginPath();
    for (let i = Math.floor(t0 * rate); i <= Math.ceil(t * rate); i++) {
      const ts = i / rate;
      const py = mid - f(ts) * amp;
      if (i === Math.floor(t0 * rate)) ctx.moveTo(x(ts), py);
      else ctx.lineTo(x(ts), py);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.stroke();
  };

  // LFP: two channels.
  for (let c = 0; c < 2; c++) {
    trace(
      (ts) => lfp(ts, c),
      y + L.lfpH * (c === 0 ? 0.3 : 0.72),
      L.lfpH * 0.28,
      120,
      withAlpha(COLORS.regular, c === 0 ? 0.9 : 0.6),
    );
  }
  y += L.lfpH + L.gap;

  // Hand velocity.
  for (let c = 0; c < 2; c++) {
    trace(
      (ts) => velocity(ts)[c],
      y + L.velH / 2,
      L.velH * 0.45,
      60,
      withAlpha(COLORS.regular, c === 0 ? 0.9 : 0.55),
    );
  }
  y += L.velH + L.gap;

  // Trials.
  ctx.fillStyle = withAlpha(COLORS.interval, 0.8);
  for (let k = Math.floor(t0 / PERIOD) - 1; k <= Math.ceil(t / PERIOD); k++) {
    const a = x(k * PERIOD + 0.35);
    const b = x(k * PERIOD + 1.75);
    ctx.fillRect(Math.round(a), Math.round(y), Math.round(b - a), L.trialsH);
  }
}

/** Full-bleed band of live-looking neural data. Purely decorative. */
function NeuralBand({ className = "" }: { className?: string }) {
  const [wrapRef, width] = useElementWidth<HTMLDivElement>();
  const [viewRef, animate] = useShouldAnimate<HTMLDivElement>();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const heightRef = useRef(0);
  const timeRef = useRef(60);

  useEffect(() => {
    const el = wrapRef.current;
    if (!canvasRef.current || !el || width === 0) return;
    heightRef.current = el.clientHeight;
    ctxRef.current = setupCanvas(canvasRef.current, width, heightRef.current);
    if (ctxRef.current)
      draw(ctxRef.current, width, heightRef.current, timeRef.current);
  }, [width, wrapRef]);

  const onFrame = useCallback(
    (dt: number) => {
      timeRef.current += dt;
      if (ctxRef.current)
        draw(ctxRef.current, width, heightRef.current, timeRef.current);
    },
    [width],
  );
  useAnimationFrame(onFrame, animate && width > 0);

  return (
    <div ref={viewRef} aria-hidden className={`relative ${className}`}>
      <div
        ref={wrapRef}
        className="absolute inset-0 [mask-image:linear-gradient(90deg,transparent,#000_22%,#000_78%,transparent)]"
      >
        <canvas ref={canvasRef} className="absolute inset-0" />
      </div>
    </div>
  );
}

export default NeuralBand;
