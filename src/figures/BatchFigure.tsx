// Ported from the "Tour" attempt (same project).
//
// What `collate` does with variable-length samples. Thirty-two samples, each
// with a different number of spikes, arrive one by one; `pad` fills each up
// to the longest, giving one rectangle of shape (32, max). Below, `chain`
// puts the same samples end to end instead. Spike counts are synthetic.

import { useEffect, useMemo, useRef } from "react";
import { INK, MUTE, TYPES } from "../lib/colors";
import {
  setupCanvas,
  useAnimationFrame,
  useElementWidth,
  useShouldAnimate,
} from "../lib/hooks";
import { hash2, mulberry32 } from "../lib/random";
import { MONO, SANS, clamp, ease } from "./draw";

const B = 32;
const ARRIVE = 0.11; // seconds per sample
const GROW = 0.35; // a row grows to its length
const PAD = 0.9; // padding fills in
const HOLD = 3.6;
const FADE = 0.6;
const CYCLE = B * ARRIVE + GROW + PAD + HOLD + FADE;

const TICK = "#555b64";
const PAD_LINE = "#b9bec6";

/** Spike counts of one batch's samples (synthetic, one-second windows). */
function countsOf(batch: number): number[] {
  const rng = mulberry32(900 + batch * 7);
  return Array.from({ length: B }, () => Math.round(380 + 1500 * rng() ** 1.4));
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
  ctx.strokeStyle = PAD_LINE;
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  for (let i = x - h; i < x + w; i += 4) {
    ctx.moveTo(i, y + h);
    ctx.lineTo(i + h, y);
  }
  ctx.stroke();
  ctx.restore();
}

function draw(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  narrow: boolean,
  compact: boolean,
) {
  ctx.clearRect(0, 0, w, h);
  const cycle = Math.floor(t / CYCLE);
  const local = t - cycle * CYCLE;
  const c = countsOf(cycle);
  const max = Math.max(...c);
  const total = c.reduce((a, b) => a + b, 0);
  const padP = ease((local - B * ARRIVE - GROW) / PAD);
  const fade = 1 - ease((local - (B * ARRIVE + GROW + PAD + HOLD)) / FADE);

  // the pink collate box
  const box = { x: 1, y: 1, w: w - 2, h: h - 2 };
  ctx.beginPath();
  ctx.roundRect(box.x, box.y, box.w, box.h, 10);
  ctx.fillStyle = TYPES.interval.fill;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();

  const px = narrow ? 12 : 16;
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = INK;
  ctx.font = `700 ${narrow ? 16 : 18}px ${MONO}`;
  ctx.fillText("collate", px, narrow ? 27 : 31);
  const cw = ctx.measureText("collate").width;
  ctx.font = `400 ${narrow ? 11.5 : 12.5}px ${SANS}`;
  ctx.fillStyle = MUTE;
  ctx.fillText("32 samples into one batch", px + cw + 10, narrow ? 27 : 31);

  // pad(...)
  const x0 = px + 26;
  const x1 = w - px;
  const W = x1 - x0;
  const top = narrow || compact ? 64 : 72;
  const pitch = narrow || compact ? 6 : 7;
  const rowH = pitch - 2;
  ctx.font = `500 ${narrow ? 11.5 : 12.5}px ${MONO}`;
  ctx.fillStyle = INK;
  ctx.fillText("pad(...)", px, top - 12);
  ctx.textAlign = "right";
  ctx.fillStyle = padP > 0.5 ? INK : MUTE;
  const arrived = clamp(Math.floor(local / ARRIVE) + 1, 0, B);
  ctx.fillText(
    padP > 0.5 ? `shape (32, ${max})` : `${arrived} of 32, uneven`,
    x1,
    top - 12,
  );
  ctx.textAlign = "left";

  // white panel behind the rows, so the pale rows read on pink
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.roundRect(x0 - 6, top - 6, W + 12, B * pitch + 10, 4);
  ctx.fill();
  ctx.strokeStyle = "rgba(17,19,24,0.18)";
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.globalAlpha = fade;
  const irr = TYPES.irregular;
  for (let i = 0; i < B; i++) {
    const y = top + i * pitch;
    if (i % 8 === 0 || i === B - 1) {
      ctx.font = `400 9.5px ${MONO}`;
      ctx.fillStyle = MUTE;
      ctx.textAlign = "right";
      ctx.fillText(String(i), x0 - 10, y + rowH);
      ctx.textAlign = "left";
    }
    const g = ease((local - i * ARRIVE) / GROW);
    if (g <= 0) continue;
    const len = (c[i] / max) * W * g;
    ctx.fillStyle = irr.fill;
    ctx.fillRect(x0, y, len, rowH);
    // ticks: one per few spikes, so density follows the count
    ctx.fillStyle = TICK;
    const n = Math.floor(len / 2.5);
    for (let k = 0; k < n; k++) {
      if (hash2(cycle * 101 + i, k) < 0.55) continue;
      ctx.fillRect(Math.round(x0 + k * 2.5 + 0.5), y, 1, rowH);
    }
    hatch(ctx, x0 + (c[i] / max) * W, y, (W - (c[i] / max) * W) * padP, rowH);
  }
  if (padP > 0) {
    ctx.strokeStyle = `rgba(17,19,24,${padP})`;
    ctx.lineWidth = 1;
    ctx.strokeRect(x0 - 3.5, top - 3.5, W + 7, B * pitch + 5);
  }
  ctx.globalAlpha = 1;

  // chain(...)
  const cy = top + B * pitch + (narrow || compact ? 44 : 50);
  ctx.font = `500 ${narrow ? 11.5 : 12.5}px ${MONO}`;
  ctx.fillStyle = INK;
  ctx.fillText("chain(...)", px, cy - 10);
  ctx.textAlign = "right";
  const sum = c.slice(0, arrived).reduce((a, b) => a + b, 0);
  ctx.fillStyle = arrived === B ? INK : MUTE;
  ctx.fillText(`shape (${arrived === B ? total : sum},)`, x1, cy - 10);
  ctx.textAlign = "left";
  ctx.globalAlpha = fade;
  let x = x0;
  for (let i = 0; i < B; i++) {
    const segW = (c[i] / total) * W;
    const g = ease((local - i * ARRIVE) / GROW);
    if (g > 0) {
      ctx.fillStyle = i % 2 ? irr.fill : "#f6dd8c";
      ctx.fillRect(x, cy, segW * g, 10);
    }
    x += segW;
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.strokeRect(x0 - 0.5, cy - 0.5, W + 1, 11);
  ctx.globalAlpha = 1;
  ctx.font = `400 ${narrow ? 11 : 12}px ${SANS}`;
  ctx.fillStyle = MUTE;
  ctx.fillText(
    narrow
      ? "Alternating shades: one sample each."
      : "The same samples end to end; alternating shades mark each sample.",
    x0,
    cy + 30,
  );
}

function BatchFigure({ compact = false }: { compact?: boolean }) {
  const [sizeRef, width] = useElementWidth<HTMLDivElement>();
  const [viewRef, animate, reduced] = useShouldAnimate<HTMLDivElement>({
    threshold: 0.1,
  });
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const t = useRef(B * ARRIVE + GROW + PAD + 0.5);
  const narrow = width < 420;
  const short = narrow || compact;
  const height = useMemo(
    () => (short ? 64 + B * 6 + 44 + 44 : 72 + B * 7 + 50 + 48),
    [short],
  );

  useEffect(() => {
    if (!width || !canvasRef.current) return;
    let cancelled = false;
    document.fonts.ready.then(() => {
      if (cancelled || !canvasRef.current) return;
      ctxRef.current = setupCanvas(canvasRef.current, width, height);
      if (reduced) t.current = B * ARRIVE + GROW + PAD + 0.5;
      if (ctxRef.current)
        draw(ctxRef.current, width, height, t.current, narrow, compact);
    });
    return () => {
      cancelled = true;
    };
  }, [width, height, narrow, compact, reduced]);

  useAnimationFrame(
    (dt) => {
      if (!ctxRef.current) return;
      t.current += dt;
      draw(ctxRef.current, width, height, t.current, narrow, compact);
    },
    animate && width > 0,
  );

  return (
    <div ref={viewRef}>
      <div ref={sizeRef} className="w-full" style={{ height }}>
        <canvas
          ref={canvasRef}
          role="img"
          aria-label="Thirty-two samples with different numbers of spikes arrive one by one and are padded to the longest, forming one rectangle of shape 32 by the maximum length. Below, the same samples are chained end to end into one long array."
          className="block"
        />
      </div>
    </div>
  );
}

export default BatchFigure;
