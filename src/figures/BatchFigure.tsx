// The batch, up close: 32 one-second windows hold different numbers of
// spikes; `collate` pads `spike_times` and `spike_units` to the longest one,
// and the rectangle goes into the model. The counts are those of the drawn
// synthetic windows, so the shape shown is the shape you would get.

import { useCallback, useEffect, useMemo, useRef } from "react";
import { INK, MUTE, TYPES } from "../lib/colors";
import {
  setupCanvas,
  useAnimationFrame,
  useElementWidth,
  useShouldAnimate,
} from "../lib/hooks";
import { mulberry32 } from "../lib/random";
import { randomFixedWindows } from "../lib/samplers";
import { makeReachRecording } from "../lib/synth";
import { MODEL_FILL, MODEL_LINE } from "./picture/model";

const MONO = "'JetBrains Mono', ui-monospace, monospace";
const SANS = "Inter, ui-sans-serif, system-ui, sans-serif";
const B = 32;
const UNITS = 20;

/** Each sample: the unit index of each spike, in time order. */
function makeBatches(): Uint8Array[][] {
  const recs = [11, 12, 13].map((seed) =>
    makeReachRecording(seed, 40, UNITS, 1, 100),
  );
  const rng = mulberry32(31);
  const wins: { rec: number; start: number; end: number }[] = [];
  recs.forEach((r, i) => {
    for (const w of randomFixedWindows([{ start: 0, end: r.duration }], 1, rng))
      wins.push({ rec: i, ...w });
  });
  // shuffle across recordings
  for (let i = wins.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [wins[i], wins[j]] = [wins[j], wins[i]];
  }
  const batches: Uint8Array[][] = [];
  for (let b = 0; b < 3; b++) {
    batches.push(
      wins.slice(b * B, (b + 1) * B).map(({ rec, start, end }) => {
        const r = recs[rec];
        const out: number[] = [];
        for (let i = 0; i < r.spikeTimes.length; i++) {
          const t = r.spikeTimes[i];
          if (t >= start && t < end) out.push(r.spikeUnits[i]);
        }
        return Uint8Array.from(out);
      }),
    );
  }
  return batches;
}

// The cycle, in seconds.
const ROW_S = 0.055; // one sample arrives
const FILL_S = 0.3; // its spikes are written in
const PAD_AT = B * ROW_S + FILL_S + 0.5;
const PAD_S = 0.8;
const SEND_AT = PAD_AT + PAD_S + 1.6;
const SEND_S = 1.0;
const FADE_AT = SEND_AT + SEND_S + 2.2;
const CYCLE = FADE_AT + 0.6;

const ease = (p: number) => {
  const x = Math.min(1, Math.max(0, p));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

interface Geo {
  w: number;
  h: number;
  box: { x: number; y: number; w: number; h: number };
  rowsX: number;
  rowsY: number;
  rowsW: number;
  pitch: number;
  rowH: number;
  model: { x: number; y: number; w: number; h: number };
}

function geometry(W: number): Geo {
  const phone = W < 480;
  const pitch = phone ? 6 : 7;
  const rowH = pitch - 2;
  const box = { x: 1, y: 1, w: W - 2, h: 0 };
  const rowsX = 16 + 22;
  const rowsY = 72;
  const rowsW = W - rowsX - 18;
  box.h = rowsY + B * pitch + 44;
  const model = { x: 1, y: box.y + box.h + 34, w: W - 2, h: 48 };
  return {
    w: W,
    h: model.y + model.h + 1,
    box,
    rowsX,
    rowsY,
    rowsW,
    pitch,
    rowH,
    model,
  };
}

function rr(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string | null,
  stroke: string | null,
  lw = 1,
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
}

function text(
  ctx: CanvasRenderingContext2D,
  s: string,
  x: number,
  y: number,
  font: string,
  color: string,
  align: CanvasTextAlign = "left",
) {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.fillText(s, x, y);
  return ctx.measureText(s).width;
}

function hatch(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  if (w <= 0.5) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = "#f3f4f6";
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = "#b9bec6";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let k = Math.floor(x / 4) * 4 - h; k < x + w; k += 4) {
    ctx.moveTo(k, y + h);
    ctx.lineTo(k + h, y);
  }
  ctx.stroke();
  ctx.restore();
}

function draw(
  ctx: CanvasRenderingContext2D,
  g: Geo,
  batches: Uint8Array[][],
  t: number,
) {
  ctx.clearRect(0, 0, g.w, g.h);
  const n = Math.floor(t / CYCLE);
  const local = t - n * CYCLE;
  const rows = batches[n % batches.length];
  const max = Math.max(...rows.map((r) => r.length));
  const tw = g.rowsW / max; // px per spike
  const padP = ease((local - PAD_AT) / PAD_S);
  const sendP = clamp01((local - SEND_AT) / SEND_S);
  const fade = 1 - ease((local - FADE_AT) / 0.6);

  // collate
  rr(ctx, g.box.x, g.box.y, g.box.w, g.box.h, 10, TYPES.interval.fill, INK, 2);
  const tx = g.box.x + 15;
  const cw = text(ctx, "collate", tx, g.box.y + 27, `700 15px ${MONO}`, INK);
  text(
    ctx,
    "pads every sample to the longest",
    tx + cw + 10,
    g.box.y + 27,
    `400 12.5px ${SANS}`,
    MUTE,
  );
  text(
    ctx,
    'batch["spike_times"]',
    tx,
    g.rowsY - 12,
    `500 12px ${MONO}`,
    INK,
  );
  const arrived = Math.min(B, Math.floor(local / ROW_S) + 1);
  text(
    ctx,
    padP > 0.5 ? `shape (${B}, ${max})` : `${arrived} samples, different lengths`,
    g.box.x + g.box.w - 15,
    g.rowsY - 12,
    `400 12px ${MONO}`,
    padP > 0.5 ? INK : MUTE,
    "right",
  );

  ctx.save();
  ctx.globalAlpha = fade;
  for (let i = 0; i < B; i++) {
    const y = g.rowsY + i * g.pitch;
    if (i % 8 === 0 || i === B - 1)
      text(
        ctx,
        String(i),
        g.rowsX - 8,
        y + g.rowH,
        `400 9.5px ${MONO}`,
        MUTE,
        "right",
      );
    const at = i * ROW_S;
    if (local < at) continue;
    const fillP = ease((local - at) / FILL_S);
    const row = rows[i];
    const len = row.length * tw;
    ctx.fillStyle = TYPES.irregular.fill;
    ctx.fillRect(g.rowsX, y, len * fillP, g.rowH);
    const shown = Math.floor(row.length * fillP);
    for (let k = 0; k < shown; k++) {
      ctx.fillStyle = `rgba(17,19,24,${0.35 + 0.6 * (row[k] / (UNITS - 1))})`;
      ctx.fillRect(Math.round(g.rowsX + k * tw), y, 1, g.rowH);
    }
    hatch(ctx, g.rowsX + len, y, (g.rowsW - len) * padP, g.rowH);
  }
  ctx.restore();

  // The rectangle, once padded.
  if (padP > 0 && fade > 0) {
    ctx.save();
    ctx.globalAlpha = padP * fade;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1;
    ctx.strokeRect(
      g.rowsX - 2.5,
      g.rowsY - 2.5,
      g.rowsW + 5,
      B * g.pitch + 3,
    );
    ctx.restore();
  }
  text(
    ctx,
    'batch["spike_units"]',
    tx,
    g.rowsY + B * g.pitch + 24,
    `500 12px ${MONO}`,
    INK,
  );
  text(
    ctx,
    padP > 0.5 ? `shape (${B}, ${max})` : "same lengths",
    g.box.x + g.box.w - 15,
    g.rowsY + B * g.pitch + 24,
    `400 12px ${MONO}`,
    padP > 0.5 ? INK : MUTE,
    "right",
  );

  // -> model
  const cx = Math.round(g.w / 2) + 0.5;
  const a0 = g.box.y + g.box.h + 3;
  const a1 = g.model.y - 3;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx, a0);
  ctx.lineTo(cx, a1 - 7);
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.moveTo(cx, a1);
  ctx.lineTo(cx - 4, a1 - 8);
  ctx.lineTo(cx + 4, a1 - 8);
  ctx.closePath();
  ctx.fill();
  if (sendP > 0 && sendP < 1) {
    const p = ease(sendP);
    const y = a0 + (a1 - a0 - 12) * p;
    ctx.save();
    ctx.globalAlpha = 1 - clamp01((p - 0.75) / 0.25);
    rr(ctx, cx - 12.5, y, 25, 10, 2, TYPES.interval.fill, INK, 1);
    ctx.restore();
  }
  const glow = sendP > 0 && sendP < 1 ? Math.sin(Math.PI * sendP) : 0;
  const shade = Math.round(239 - 19 * glow);
  rr(
    ctx,
    g.model.x,
    g.model.y,
    g.model.w,
    g.model.h,
    10,
    glow ? `rgb(${shade},${shade},${shade + 2})` : MODEL_FILL,
    MODEL_LINE,
    2,
  );
  const mw = text(
    ctx,
    "model(**batch)",
    g.model.x + 15,
    g.model.y + g.model.h / 2 + 5,
    `700 14px ${MONO}`,
    INK,
  );
  text(
    ctx,
    "any nn.Module",
    g.model.x + 15 + mw + 12,
    g.model.y + g.model.h / 2 + 5,
    `400 12.5px ${SANS}`,
    MUTE,
  );
}

function BatchFigure() {
  const [sizeRef, width] = useElementWidth<HTMLDivElement>();
  const [viewRef, animate, reduced] = useShouldAnimate<HTMLDivElement>({
    threshold: 0.2,
  });
  const batches = useMemo(() => makeBatches(), []);
  const geo = useMemo(() => (width > 0 ? geometry(width) : null), [width]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  // Start with a padded batch on screen, so a first look already shows it.
  const tRef = useRef(PAD_AT + PAD_S + 0.4);

  const paint = useCallback(() => {
    if (ctxRef.current && geo) draw(ctxRef.current, geo, batches, tRef.current);
  }, [geo, batches]);

  useEffect(() => {
    if (!geo || !canvasRef.current) return;
    let cancelled = false;
    document.fonts.ready.then(() => {
      if (cancelled || !canvasRef.current) return;
      ctxRef.current = setupCanvas(canvasRef.current, geo.w, geo.h);
      paint();
    });
    return () => {
      cancelled = true;
    };
  }, [geo, paint]);

  useAnimationFrame(
    (dt) => {
      tRef.current += dt;
      paint();
    },
    !!geo && animate && !reduced,
  );

  return (
    <div ref={viewRef}>
      <div ref={sizeRef} style={{ height: geo?.h ?? 400 }}>
        <canvas ref={canvasRef} aria-hidden className="block" />
      </div>
      <p className="sr-only">
        Thirty-two one-second windows with different numbers of spikes arrive
        in collate, which pads them to the longest, forming a rectangle that
        goes into the model as model(**batch).
      </p>
    </div>
  );
}

export default BatchFigure;
