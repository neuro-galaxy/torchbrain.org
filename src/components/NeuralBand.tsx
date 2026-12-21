import { useCallback, useEffect, useRef } from "react";
import {
  INK,
  TICK,
  TRACE,
  TRACE_2,
  TRIAL_FILL,
  TRIAL_LINE,
  TYPES,
  WINDOW_TINT,
  WINDOW_TINT_ALPHA,
} from "../lib/colors";
import {
  setupCanvas,
  useAnimationFrame,
  useElementWidth,
  useShouldAnimate,
} from "../lib/hooks";
import { hash2, valueNoise } from "../lib/random";

// A quiet, endless stream of one synthetic recording, drawn like the figures
// further down: one pastel lane per kind of data (spikes, sampled signals,
// trials), scrolling right to left like a live acquisition. No labels: it is
// a texture for the first screen, not a diagram.

const PX_PER_S = 70; // scroll speed and time scale
const PERIOD = 2.3; // seconds between trial starts
const NUM_UNITS = 6;
const DRIFT = 26; // px per second the dashed window moves to the right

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

/** LFP: slow waves with a faster rhythm that pauses during reaches. */
function lfp(t: number, ch: number): number {
  const [vx, vy] = velocity(t);
  const beta = 1 - Math.min(1, 1.4 * Math.hypot(vx, vy));
  return (
    0.7 * valueNoise(t * 1.4, 11 + ch) +
    0.12 * beta * Math.sin(2 * Math.PI * 4.5 * t + ch * 1.7) +
    0.04 * valueNoise(t * 12, 31 + ch)
  );
}

interface Lane {
  type: keyof typeof TYPES;
  y: number;
  h: number;
}

function layout(h: number) {
  const gap = 5;
  const inner = h - 2 - 2 * gap;
  const hs = [0.44, 0.32, 0.24].map((f) => Math.round(inner * f));
  const types: (keyof typeof TYPES)[] = ["irregular", "regular", "interval"];
  let y = 1;
  const lanes: Lane[] = types.map((type, i) => {
    const lane = { type, y, h: hs[i] };
    y += hs[i] + gap;
    return lane;
  });
  return lanes;
}

function draw(ctx: CanvasRenderingContext2D, w: number, h: number, t: number) {
  ctx.clearRect(0, 0, w, h);
  const lanes = layout(h);

  // One pastel lane per field, outlined like the figures further down.
  for (const lane of lanes) {
    ctx.beginPath();
    ctx.roundRect(0.75, lane.y + 0.75, w - 1.5, lane.h - 1.5, 6);
    ctx.fillStyle = TYPES[lane.type].fill;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }

  const x0 = 10;
  const x1 = w - 10;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, 0, x1 - x0, h);
  ctx.clip();
  const span = (x1 - x0) / PX_PER_S;
  const t0 = t - span;
  const x = (time: number) => x0 + (time - t0) * PX_PER_S;

  // Spikes: cosine-tuned units, deterministic in time.
  {
    const lane = lanes[0];
    const top = lane.y + 4;
    const rowH = (lane.h - 8) / NUM_UNITS;
    const dt = 0.01;
    ctx.fillStyle = TICK;
    for (let b = Math.floor(t0 / dt); b <= Math.ceil(t / dt); b++) {
      const [vx, vy] = velocity(b * dt + 0.08);
      const speed = Math.hypot(vx, vy);
      for (let u = 0; u < NUM_UNITS; u++) {
        const pref = (2 * Math.PI * u) / NUM_UNITS;
        const proj = Math.max(0, vx * Math.cos(pref) + vy * Math.sin(pref));
        const rate = 4 + 55 * Math.pow(proj, 1.5) + 4 * speed;
        if (hash2(u * 977 + 1, b) < rate * dt) {
          const ts = (b + hash2(u * 13 + 2, b)) * dt;
          ctx.fillRect(
            Math.round(x(ts)),
            Math.round(top + u * rowH + rowH * 0.12),
            1,
            Math.max(2, Math.round(rowH * 0.76)),
          );
        }
      }
    }
  }

  const trace = (
    f: (ts: number) => number,
    mid: number,
    amp: number,
    rate: number,
    color: string,
    width: number,
  ) => {
    ctx.beginPath();
    const i0 = Math.floor(t0 * rate);
    for (let i = i0; i <= Math.ceil(t * rate); i++) {
      const ts = i / rate;
      const py = mid - f(ts) * amp;
      if (i === i0) ctx.moveTo(x(ts), py);
      else ctx.lineTo(x(ts), py);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineJoin = "round";
    ctx.stroke();
  };

  // A sampled signal: LFP, with hand velocity beneath it.
  {
    const lane = lanes[1];
    const mid = lane.y + lane.h / 2;
    trace((ts) => velocity(ts)[1], mid, lane.h * 0.3, 60, TRACE_2, 1.2);
    trace((ts) => lfp(ts, 0), mid, lane.h * 0.3, 120, TRACE, 1.1);
  }

  // Trials.
  {
    const lane = lanes[2];
    ctx.lineWidth = 1.2;
    for (let k = Math.floor(t0 / PERIOD) - 1; k <= Math.ceil(t / PERIOD); k++) {
      const a = Math.round(x(k * PERIOD + 0.35)) + 0.5;
      const b = Math.round(x(k * PERIOD + 1.75)) + 0.5;
      ctx.beginPath();
      ctx.roundRect(a, lane.y + 4.5, b - a, lane.h - 9, 2.5);
      ctx.fillStyle = TRIAL_FILL;
      ctx.fill();
      ctx.strokeStyle = TRIAL_LINE;
      ctx.stroke();
    }
  }
  ctx.restore();

  // One dashed warm window drifting slowly across, a hint of sampling.
  const winW = Math.round(PX_PER_S * 1.2);
  const travel = w + winW;
  const wx = Math.round(((t * DRIFT) % travel) - winW) + 0.5;
  ctx.save();
  ctx.globalCompositeOperation = "multiply";
  ctx.fillStyle = WINDOW_TINT;
  ctx.globalAlpha = WINDOW_TINT_ALPHA;
  ctx.fillRect(wx, 0, winW, h);
  ctx.restore();
  ctx.save();
  ctx.setLineDash([5, 4]);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(wx, 0.75, winW, h - 1.5);
  ctx.restore();
}

/** A slim, unlabeled strip of live-looking neural data. Purely decorative. */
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
    const redraw = () => {
      if (ctxRef.current)
        draw(ctxRef.current, width, heightRef.current, timeRef.current);
    };
    redraw();
    document.fonts.ready.then(redraw);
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
      <div ref={wrapRef} className="absolute inset-0">
        <canvas ref={canvasRef} className="absolute inset-0" />
      </div>
    </div>
  );
}

export default NeuralBand;
