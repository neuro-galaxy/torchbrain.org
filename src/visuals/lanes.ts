// Drawing the fields of one `Data` recording on a shared time axis.

import { lowerBound, type ReachRecording } from "../lib/synth";
import { INK, rgba, snap, strokeBox, text, vline } from "./draw";

export type FieldKey = "spikes" | "lfp" | "cursor" | "trials";

export interface FieldInfo {
  key: FieldKey;
  name: string;
  type: string;
  detail: string;
  color: string;
}

export const FIELDS: FieldInfo[] = [
  {
    key: "spikes",
    name: "spikes",
    type: "IrregularTimeSeries",
    detail: "24 units",
    color: INK.irregular,
  },
  {
    key: "lfp",
    name: "lfp",
    type: "RegularTimeSeries",
    detail: "250 Hz",
    color: INK.regular,
  },
  {
    key: "cursor",
    name: "cursor.vel",
    type: "RegularTimeSeries",
    detail: "100 Hz",
    color: INK.regular,
  },
  {
    key: "trials",
    name: "trials",
    type: "Interval",
    detail: "",
    color: INK.interval,
  },
];

export interface LaneBox {
  key: FieldKey;
  y: number;
  h: number;
}

/** Layout lanes top to bottom, with `gap` between them. */
export function layoutLanes(
  y0: number,
  heights: Record<FieldKey, number>,
  gap: number,
): LaneBox[] {
  let y = y0;
  return FIELDS.map(({ key }) => {
    const box = { key, y, h: heights[key] };
    y += heights[key] + gap;
    return box;
  });
}

/** Draw one field of `rec` between times t0 and t1 into [x0, x1] x lane. */
export function drawField(
  ctx: CanvasRenderingContext2D,
  rec: ReachRecording,
  lane: LaneBox,
  x0: number,
  x1: number,
  t0: number,
  t1: number,
  alpha = 1,
  tickW = 1,
) {
  const sx = (t: number) => x0 + ((t - t0) / (t1 - t0)) * (x1 - x0);
  const { y, h } = lane;

  if (lane.key === "spikes") {
    drawRaster(ctx, rec, lane, sx, t0, t1, alpha, tickW);
    return;
  }

  if (lane.key === "lfp" || lane.key === "cursor") {
    const traces =
      lane.key === "lfp" ? rec.lfp : (rec.handVel as Float32Array[]);
    const rate = lane.key === "lfp" ? rec.lfpRate : rec.handRate;
    const n = traces.length;
    const bandH = h / n;
    const scale = lane.key === "lfp" ? 0.5 : 0.62;
    traces.forEach((x, c) => {
      const mid = y + bandH * (c + 0.5);
      ctx.strokeStyle = rgba(INK.regular, (c === 0 ? 0.95 : 0.6) * alpha);
      ctx.lineWidth = 1;
      ctx.beginPath();
      const a = Math.max(0, Math.floor(t0 * rate));
      const b = Math.min(x.length - 1, Math.ceil(t1 * rate));
      // At most ~1.5 points per pixel.
      const step = Math.max(1, Math.floor((b - a) / ((x1 - x0) * 1.5)));
      for (let i = a; i <= b; i += step) {
        const px = sx(i / rate);
        const py = mid - x[i] * bandH * scale;
        if (i === a) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    });
    return;
  }

  // trials
  for (const iv of rec.trials) {
    if (iv.end <= t0 || iv.start >= t1) continue;
    const a = Math.max(x0, sx(iv.start));
    const b = Math.min(x1, sx(iv.end));
    ctx.fillStyle = rgba(INK.interval, 0.22 * alpha);
    ctx.fillRect(snap(a), snap(y), snap(b) - snap(a), snap(h));
    strokeBox(ctx, a, y, b - a, h, rgba(INK.interval, 0.9 * alpha));
  }
}

/**
 * A spike raster: one row per unit on an integer pixel pitch, one crisp
 * vertical tick per spike, snapped to the device pixel grid.
 */
export function drawRaster(
  ctx: CanvasRenderingContext2D,
  rec: ReachRecording,
  lane: LaneBox,
  sx: (t: number) => number,
  t0: number,
  t1: number,
  alpha = 1,
  tickW = 1,
  color = INK.irregular,
) {
  const d = Math.min(2, window.devicePixelRatio || 1);
  const pitch = Math.max(1, Math.floor(lane.h / rec.numUnits));
  const tickH = pitch >= 3 ? pitch - 1 : pitch;
  const y0 = Math.round(lane.y);
  const w = Math.max(1, Math.round(tickW * d)) / d;
  ctx.fillStyle = rgba(color, alpha);
  const i0 = lowerBound(rec.spikeTimes, t0);
  const i1 = lowerBound(rec.spikeTimes, t1);
  for (let i = i0; i < i1; i++) {
    const x = Math.round(sx(rec.spikeTimes[i]) * d) / d;
    ctx.fillRect(x, y0 + rec.spikeUnits[i] * pitch, w, tickH);
  }
}

/** Field labels in a left column: name, then its type in the type's color. */
export function drawFieldLabel(
  ctx: CanvasRenderingContext2D,
  info: FieldInfo,
  lane: LaneBox,
  x: number,
  compact = false,
) {
  if (compact) {
    text(ctx, info.name, x, lane.y + lane.h / 2 + 4, INK.text, 11);
    return;
  }
  // name, type and detail on a 14px baseline grid from the lane's top
  const top = Math.round(lane.y) + 10;
  text(ctx, info.name, x, top, INK.text, 12.5, "left", 500);
  text(ctx, info.type, x, top + 15, info.color, 10.5);
  if (info.detail) text(ctx, info.detail, x, top + 29, INK.muted, 10.5);
}

/** A dashed vertical edge. */
export function dashedV(
  ctx: CanvasRenderingContext2D,
  x: number,
  y0: number,
  y1: number,
  color: string,
) {
  for (let y = y0; y < y1; y += 6) vline(ctx, x, y, Math.min(y1, y + 3), color);
}
