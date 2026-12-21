// A locator: a flat schematic of the picture (its boxes, lanes, recordings
// and cells; no ticks, no text) with one part at full color and a firm
// outline and the rest pale, like an atlas inset. Wide screens get the
// picture's wide layout; phones get its stacked layout.

import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { INK, TYPES, WINDOW_TINT } from "../../lib/colors";
import { mulberry32 } from "../../lib/random";
import { BOX_FILL, MODEL_FILL, MODEL_LINE, type Box } from "../ink/canvas";
import { GROUPS, cellX, cellY, computeGeo } from "./model";

export type Part = "recording" | "window" | "sampler" | "batch";

type Fill = keyof typeof TYPES;
type Line = [number, number, number, number];

interface Schema {
  w: number;
  h: number;
  wall: Box;
  lanes: { box: Box; type: Fill; bands: Box[] }[];
  sampler: Box;
  batch: Box;
  cells: { box: Box; type: Fill }[];
  model: Box;
  samplerArrow: Line;
  feedArrow: Line;
  modelArrow: Line;
  windows: Box[];
  focus: { band: Box; window: Box };
}

const fillOf = (kind: string): Fill =>
  kind === "spikes" ? "irregular" : "regular";

/** The wide picture, as drawn at 1440 wide. */
function wideSchema(): Schema {
  const g = computeGeo(1136, 500);
  const rng = mulberry32(3);
  const lanes = g.lanes.map((l) => ({
    box: l.box,
    type: fillOf(l.group.kind),
    bands: l.bands.map((b) => ({ x: b.x, y: b.y, w: b.w, h: b.h })),
  }));
  const at = (band: Box, frac: number, scale = 1): Box => {
    const w = g.winW * scale;
    const h = band.h + 4 + (scale > 1 ? 10 : 0);
    return {
      x: band.x + (band.w - w) * frac,
      y: band.y + band.h / 2 - h / 2,
      w,
      h,
    };
  };
  const all = lanes.flatMap((l) => l.bands);
  const nb = lanes[0].bands.length;
  const focusBand = all[1];
  const sy = g.sampler.y + g.sampler.h / 2;
  const by = g.batch.y + g.batch.h / 2;
  const cx = g.batch.x + g.batch.w / 2;
  return {
    w: g.w,
    h: g.h,
    wall: g.wall,
    lanes,
    sampler: g.sampler,
    batch: g.batch,
    cells: Array.from({ length: 32 }, (_, k) => ({
      box: { x: cellX(g, k), y: cellY(g, k), w: g.cellW, h: g.cellH },
      type: (rng() < 0.6 ? "irregular" : "regular") as Fill,
    })),
    model: g.model,
    samplerArrow: [g.sampler.x - 2, sy, g.wall.x + g.wall.w + 3, sy],
    feedArrow: [g.wall.x + g.wall.w + 3, by, g.batch.x - 2, by],
    modelArrow: [cx, g.batch.y + g.batch.h + 3, cx, g.model.y - 3],
    windows: [
      at(all[0], 0.28),
      at(all[nb + 2], 0.62),
      at(all[2 * nb + 1], 0.2),
      at(all[3 * nb], 0.5),
      at(all[4 * nb + 1], 0.74),
      at(all[nb], 0.88),
    ],
    focus: { band: focusBand, window: at(focusBand, 0.42, 3.2) },
  };
}

/** The stacked picture, as on phones: sampler, wall, batch, model. */
function stackedSchema(): Schema {
  const W = 200;
  const rng = mulberry32(3);
  const sampler = { x: 1, y: 1, w: W - 2, h: 22 };
  const wall = { x: 1, y: 38, w: W - 2, h: 0 };
  let y = wall.y + 12;
  const lanes = GROUPS.map((gr) => {
    const box = { x: 8, y, w: W - 16, h: 22 };
    const bands = [0, 1].map((i) => ({
      x: 14,
      y: y + 5 + i * 7,
      w: (W - 28) * (i === 0 ? 0.7 + 0.3 * rng() : 0.55 + 0.4 * rng()),
      h: 5,
    }));
    y += 26;
    return { box, type: fillOf(gr.kind), bands };
  });
  wall.h = y + 4 - wall.y;
  const batch = { x: 1, y: wall.y + wall.h + 16, w: W - 2, h: 58 };
  const cells: Schema["cells"] = [];
  const cw = (W - 20 - 7 * 3) / 8;
  for (let k = 0; k < 32; k++)
    cells.push({
      box: {
        x: 10 + (k % 8) * (cw + 3),
        y: batch.y + 12 + Math.floor(k / 8) * 10,
        w: cw,
        h: 8,
      },
      type: rng() < 0.6 ? "irregular" : "regular",
    });
  const model = { x: 1, y: batch.y + batch.h + 16, w: W - 2, h: 18 };
  const all = lanes.flatMap((l) => l.bands);
  const at = (band: Box, frac: number, scale = 1): Box => {
    const w = 12 * scale;
    const h = band.h + (scale > 1 ? 8 : 3);
    return {
      x: band.x + (band.w - w) * frac,
      y: band.y + band.h / 2 - h / 2,
      w,
      h,
    };
  };
  const cx = W / 2;
  return {
    w: W,
    h: model.y + model.h + 1,
    wall,
    lanes,
    sampler,
    batch,
    cells,
    model,
    samplerArrow: [cx, sampler.y + sampler.h + 2, cx, wall.y - 2],
    feedArrow: [cx, wall.y + wall.h + 2, cx, batch.y - 2],
    modelArrow: [cx, batch.y + batch.h + 2, cx, model.y - 2],
    windows: [
      at(all[0], 0.3),
      at(all[3], 0.7),
      at(all[4], 0.2),
      at(all[6], 0.55),
      at(all[9], 0.8),
    ],
    focus: { band: all[0], window: at(all[0], 0.4, 2.6) },
  };
}

function rect(
  ctx: CanvasRenderingContext2D,
  b: Box,
  r: number,
  fill: string | null,
  stroke: string | null,
  lw: number,
) {
  ctx.beginPath();
  ctx.roundRect(b.x, b.y, b.w, b.h, r);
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

function line(
  ctx: CanvasRenderingContext2D,
  [x0, y0, x1, y1]: Line,
  lw: number,
) {
  const a = Math.atan2(y1 - y0, x1 - x0);
  const hl = 4 * lw;
  ctx.strokeStyle = INK;
  ctx.fillStyle = INK;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1 - hl * Math.cos(a), y1 - hl * Math.sin(a));
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(
    x1 - hl * Math.cos(a) - 2 * lw * Math.sin(a),
    y1 - hl * Math.sin(a) + 2 * lw * Math.cos(a),
  );
  ctx.lineTo(
    x1 - hl * Math.cos(a) + 2 * lw * Math.sin(a),
    y1 - hl * Math.sin(a) - 2 * lw * Math.cos(a),
  );
  ctx.fill();
}

function windowMark(ctx: CanvasRenderingContext2D, b: Box, lw: number) {
  ctx.save();
  ctx.globalCompositeOperation = "multiply";
  ctx.fillStyle = WINDOW_TINT;
  ctx.globalAlpha *= 0.75;
  ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.restore();
  ctx.save();
  ctx.setLineDash([3 * lw, 2 * lw]);
  ctx.strokeStyle = INK;
  ctx.lineWidth = lw;
  ctx.strokeRect(b.x, b.y, b.w, b.h);
  ctx.restore();
}

/** Draw the schematic; `full` decides what is drawn at full strength. */
function drawSchema(
  ctx: CanvasRenderingContext2D,
  S: Schema,
  part: Part,
  px: number, // one screen pixel, in schema units
) {
  const pass = (full: boolean) => {
    const on = (p: Part) => full === (p === part);
    const thin = px;
    const firm = 2 * px;
    if (!full) {
      rect(ctx, S.wall, 10, BOX_FILL, INK, thin);
      for (const l of S.lanes) {
        rect(ctx, l.box, 4, TYPES[l.type].fill, INK, thin);
        for (const b of l.bands) rect(ctx, b, 1.5, "#fff", INK, thin * 0.6);
      }
      rect(ctx, S.sampler, 7, TYPES.irregular.fill, INK, thin);
      rect(ctx, S.batch, 7, TYPES.interval.fill, INK, thin);
      for (const c of S.cells)
        rect(ctx, c.box, 1.5, TYPES[c.type].fill, INK, thin * 0.6);
      rect(ctx, S.model, 7, MODEL_FILL, MODEL_LINE, thin);
      line(ctx, S.samplerArrow, thin);
      line(ctx, S.feedArrow, thin);
      line(ctx, S.modelArrow, thin);
      for (const w of S.windows) windowMark(ctx, w, thin);
      return;
    }
    if (on("recording")) {
      rect(ctx, S.focus.band, 2, "#fff", INK, firm);
    }
    if (on("window")) {
      rect(ctx, S.focus.band, 2, "#fff", INK, thin);
      windowMark(ctx, S.focus.window, firm);
    }
    if (on("sampler")) {
      rect(ctx, S.sampler, 7, TYPES.irregular.fill, INK, firm);
      line(ctx, S.samplerArrow, firm * 0.75);
      for (const w of S.windows) windowMark(ctx, w, firm * 0.75);
    }
    if (on("batch")) {
      rect(ctx, S.batch, 7, TYPES.interval.fill, INK, firm);
      for (const c of S.cells)
        rect(ctx, c.box, 1.5, TYPES[c.type].fill, INK, thin);
      line(ctx, S.modelArrow, firm * 0.75);
      rect(ctx, S.model, 7, MODEL_FILL, INK, firm);
    }
  };
  ctx.save();
  ctx.globalAlpha = 0.3;
  pass(false);
  ctx.restore();
  pass(true);
}

const PHONE = "(max-width: 639px)";
function subscribe(cb: () => void) {
  const mq = window.matchMedia(PHONE);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

function Locator({ part, className = "" }: { part: Part; className?: string }) {
  const phone = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(PHONE).matches,
    () => false,
  );
  const ref = useRef<HTMLCanvasElement | null>(null);
  const S = useMemo(() => (phone ? stackedSchema() : wideSchema()), [phone]);
  const width = phone ? 168 : 300;
  const M = 3;
  const s = (width - 2 * M) / S.w;
  const height = Math.round(S.h * s) + 2 * M;

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr * s, 0, 0, dpr * s, dpr * M, dpr * M);
    drawSchema(ctx, S, part, 1 / s);
  }, [S, part, width, height, s]);

  return (
    <canvas
      ref={ref}
      aria-hidden
      className={`block ${className}`}
      style={{ width, height }}
    />
  );
}

export default Locator;
