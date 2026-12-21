// Canvas drawing in the site's graphic language: firm dark outlines, rounded
// boxes, flat pastel fills by data type, dark gray ticks, dashed warm windows.
// Shared by the picture and the zoom-in figures.

import { INK, TYPES, WINDOW_TINT } from "../../lib/colors";

export const MONO = "'JetBrains Mono', ui-monospace, monospace";
export const SANS = "Inter, ui-sans-serif, system-ui, sans-serif";

export const SPIKE_INK = "#30343b";
export const BOX_FILL = "#f8f8f8";
export const MODEL_FILL = "#efefef";
export const MODEL_LINE = "#9aa0a8";
export const GHOST = "#c3c8cf";
export const GHOST_FILL = "#f1f2f4";

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function roundRect(
  ctx: CanvasRenderingContext2D,
  b: Box,
  r: number,
  fill: string | null,
  stroke: string | null,
  lw = 1,
) {
  // Align odd-width strokes to the pixel grid.
  const o = lw % 2 === 1 ? 0.5 : 0;
  ctx.beginPath();
  ctx.roundRect(b.x + o, b.y + o, b.w - 2 * o, b.h - 2 * o, r);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.lineWidth = lw;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

export function arrow(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color = INK,
  lw = 1.5,
) {
  const a = Math.atan2(y1 - y0, x1 - x0);
  const hl = 8;
  const hw = 4;
  const bx = x1 - hl * Math.cos(a);
  const by = y1 - hl * Math.sin(a);
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(bx, by);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(bx - hw * Math.sin(a), by + hw * Math.cos(a));
  ctx.lineTo(bx + hw * Math.sin(a), by - hw * Math.cos(a));
  ctx.closePath();
  ctx.fill();
}

export function text(
  ctx: CanvasRenderingContext2D,
  s: string,
  x: number,
  y: number,
  font: string,
  color: string,
  align: CanvasTextAlign = "left",
): number {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  ctx.fillText(s, x, y);
  return ctx.measureText(s).width;
}

/** The dashed warm window: a tint, then a dashed dark outline. */
export function dashedWindow(
  ctx: CanvasRenderingContext2D,
  b: Box,
  alpha = 1,
  tint = 0.5,
  lw = 1.25,
) {
  ctx.save();
  ctx.globalCompositeOperation = "multiply";
  ctx.globalAlpha = alpha * tint;
  ctx.fillStyle = WINDOW_TINT;
  ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.setLineDash([3, 2]);
  ctx.strokeStyle = INK;
  ctx.lineWidth = lw;
  ctx.strokeRect(
    Math.round(b.x) + 0.5,
    Math.round(b.y) + 0.5,
    Math.round(b.w) - 1,
    Math.round(b.h) - 1,
  );
  ctx.restore();
}

/** Diagonal hatching, for padding. */
export function hatch(
  ctx: CanvasRenderingContext2D,
  b: Box,
  color = "#b9bec6",
  fill = "#f3f4f6",
) {
  if (b.w <= 0.5) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(b.x, b.y, b.w, b.h);
  ctx.clip();
  ctx.fillStyle = fill;
  ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let k = Math.floor(b.x / 5) * 5 - b.h; k < b.x + b.w; k += 5) {
    ctx.moveTo(k, b.y + b.h);
    ctx.lineTo(k + b.h, b.y);
  }
  ctx.stroke();
  ctx.restore();
}

/** A pale lane in its data type's color, with a firm outline. */
export function lane(
  ctx: CanvasRenderingContext2D,
  b: Box,
  type: keyof typeof TYPES,
  stroke = INK,
) {
  roundRect(ctx, b, 6, TYPES[type].fill, stroke, 1.5);
}

/** Spike ticks for sorted events in [t0, t1), one row per unit. */
export function ticks(
  ctx: CanvasRenderingContext2D,
  times: ArrayLike<number>,
  units: ArrayLike<number>,
  numUnits: number,
  t0: number,
  t1: number,
  b: Box,
  color = SPIKE_INK,
) {
  ctx.fillStyle = color;
  const rowH = b.h / numUnits;
  const th = Math.max(1.5, rowH - 1.5);
  const sx = b.w / (t1 - t0);
  for (let i = 0; i < times.length; i++) {
    const t = times[i];
    if (t < t0) continue;
    if (t >= t1) break;
    const x = Math.round(b.x + (t - t0) * sx);
    ctx.fillRect(x, b.y + units[i] * rowH + (rowH - th) / 2, 1, th);
  }
}

/** A regular signal in [t0, t1) as a line, one point per pixel column. */
export function trace(
  ctx: CanvasRenderingContext2D,
  values: ArrayLike<number>,
  rate: number,
  t0: number,
  t1: number,
  b: Box,
  color: string,
  amp = 0.45,
  lw = 1.2,
) {
  const mid = b.y + b.h / 2;
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineJoin = "round";
  ctx.beginPath();
  const cols = Math.max(2, Math.round(b.w));
  for (let c = 0; c <= cols; c++) {
    const t = t0 + ((t1 - t0) * c) / cols;
    const i = Math.min(values.length - 1, Math.max(0, Math.round(t * rate)));
    const y = mid - values[i] * amp * b.h;
    if (c === 0) ctx.moveTo(b.x + c * (b.w / cols), y);
    else ctx.lineTo(b.x + c * (b.w / cols), y);
  }
  ctx.stroke();
}

export const ease = (p: number) => {
  const x = Math.min(1, Math.max(0, p));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
