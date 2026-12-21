// Multi-dataset training. A wall of recordings from five public datasets sits
// inside one NestedDataset. A sampler opens equal-length windows at random
// across the whole wall; each window's crop travels into the next free cell of
// a batch of 32, so spiking and trace samples end up side by side. A full
// batch goes on to the model, and new crops overwrite it. Ported from the
// round-one "Tuned" option and redrawn in the paper figures' style.

import { useCallback, useEffect, useMemo, useRef } from "react";
import { BOX, INK, MUTE, TRACE, TYPES, WINDOW_TINT } from "../lib/colors";
import { PERICH_SESSIONS } from "../lib/content";
import {
  setupCanvas,
  useAnimationFrame,
  useElementWidth,
  useShouldAnimate,
} from "../lib/hooks";
import { hash2, mulberry32, uniform, valueNoise } from "../lib/random";
import { MONO, SANS, clamp, ease } from "./draw";

/* -------------------------------------------------------------------------- */
/* The datasets on the wall                                                   */
/* -------------------------------------------------------------------------- */

type Kind = "spikes" | "calcium" | "ieeg";

interface Group {
  id: string; // brainset id
  cls: string; // Dataset class, and the dataset name in a list NestedDataset
  modality: string;
  count?: string; // only where the library documents it
  kind: Kind;
  shown: number; // recordings drawn (not a claim about the dataset's size)
  ids?: string[]; // real recording ids, where known
}

// Counts: PerichMillerPopulation2018 (111), ChurchlandShenoyNeural2012 (10)
// and OdohertySabesNonhuman2017 (47) docstrings; the Allen pipeline's
// session_ids.txt lists 1,334 sessions. Allen ids are from that list.
const GROUPS: Group[] = [
  {
    id: "perich_miller_population_2018",
    cls: "PerichMillerPopulation2018",
    modality: "spiking",
    count: "111 recordings",
    kind: "spikes",
    shown: 3,
    ids: [0, 13, 27, 41, 58, 77].map((i) => PERICH_SESSIONS[i]),
  },
  {
    id: "churchland_shenoy_neural_2012",
    cls: "ChurchlandShenoyNeural2012",
    modality: "spiking",
    count: "10 recordings",
    kind: "spikes",
    shown: 2,
  },
  {
    id: "odoherty_sabes_nonhuman_2017",
    cls: "OdohertySabesNonhuman2017",
    modality: "spiking",
    count: "47 recordings",
    kind: "spikes",
    shown: 2,
  },
  {
    id: "allen_visual_coding_ophys_2016",
    cls: "AllenVisualCodingOphys2016",
    modality: "calcium imaging",
    count: "1,334 sessions",
    kind: "calcium",
    shown: 2,
    ids: ["501574836", "501729039", "502254330", "507691735"],
  },
  {
    id: "kochi_visualnaming_ds006914",
    cls: "KochiVisualNamingDS006914",
    modality: "iEEG",
    kind: "ieeg",
    shown: 2,
  },
];

const KIND_TYPE = {
  spikes: TYPES.irregular,
  calcium: TYPES.regular,
  ieeg: TYPES.regular,
} as const;

const TICK = "#2b2f36"; // spikes in a crop
const WALL_TICK = "#3b4048"; // ... and on the wall
const PINK = TYPES.interval.fill;
const GRAY_FILL = "#efefef";
const GRAY_LINE = "#9aa0a8";
const GRAY_TEXT = "#5f656d";

const BATCH = 32;
const COLS = 4;
const ROWS = BATCH / COLS;
const SPAWN_S = 0.4; // a new window about this often
const OPEN_S = 0.35; // a window opens on its recording
const FLY_S = 1.35; // ... then its crop travels to its cell
const MARK_S = 0.35; // the window stays marked a little after landing
const FADE_S = 0.5;
const HOLD_S = 0.7; // a full batch waits this long
const SEND_S = 1.1; // ... then goes to the model

/* -------------------------------------------------------------------------- */
/* Geometry                                                                   */
/* -------------------------------------------------------------------------- */

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Strip {
  g: number;
  kind: Kind;
  id: string; // what NestedDataset would call it
  x: number;
  y: number;
  len: number; // px
  seed: number;
}

interface Geo {
  w: number;
  h: number;
  stacked: boolean;
  outer: Rect; // the NestedDataset box
  lanes: Rect[];
  strips: Strip[];
  bandH: number;
  rows: number;
  winW: number;
  batch: Rect; // the pink batch box
  gridX: number;
  gridY: number;
  cellW: number;
  cellH: number;
  gap: number;
  model: Rect;
  arrow: [number, number, number]; // x, y0, y1 (batch -> model)
}

function computeGeo(w: number): Geo {
  const stacked = w < 820;
  const bandH = stacked ? 16 : 18;
  const pitch = bandH + (stacked ? 5 : 6);
  const rows = 3;
  const winW = Math.round(bandH * 2.3);
  const pad = stacked ? 10 : 14;
  const labelH = stacked ? 36 : 26;

  const outerW = stacked ? w : Math.round(w * 0.62);
  const laneX = pad;
  const laneW = outerW - 2 * pad;
  const bandX = laneX + 12;
  const bandW = laneW - 24;

  const rng = mulberry32(11);
  const lanes: Rect[] = [];
  const strips: Strip[] = [];
  let y = stacked ? 46 : 56;
  GROUPS.forEach((g, gi) => {
    const h = labelH + g.shown * pitch - (pitch - bandH) + 12;
    lanes.push({ x: laneX, y, w: laneW, h });
    // The longest recording of each dataset spans the lane; the rest vary.
    const longest = Math.floor(rng() * g.shown);
    for (let i = 0; i < g.shown; i++) {
      const frac = i === longest ? 1 : uniform(rng, 0.42, 0.96);
      strips.push({
        g: gi,
        kind: g.kind,
        id: `${g.cls}/${g.ids ? g.ids[i] : "<recording_id>"}`,
        x: bandX,
        y: y + labelH + i * pitch,
        len: Math.round(bandW * frac),
        seed: gi * 100 + i + 1,
      });
    }
    y += h + 8;
  });
  const outerH = y - 8 + pad;
  const outer = { x: 1, y: 1, w: outerW - 2, h: outerH - 2 };

  // The batch: a 4 x 8 grid of cells shaped like a window, in a pink box.
  const gap = stacked ? 4 : 5;
  const bpad = stacked ? 12 : 16;
  const head = stacked ? 40 : 46;
  const batchW = stacked ? Math.min(w, 420) : Math.round(w * 0.31);
  const cellW = Math.floor((batchW - 2 * bpad - (COLS - 1) * gap) / COLS);
  const cellH = Math.round((cellW * bandH) / winW);
  const gridW = COLS * cellW + (COLS - 1) * gap;
  const gridH = ROWS * cellH + (ROWS - 1) * gap;
  const batchH = head + gridH + bpad;
  const modelH = 40;
  const arrowLen = stacked ? 26 : 28;
  const rightH = batchH + arrowLen + modelH;

  let batchX: number;
  let batchY: number;
  let h: number;
  if (stacked) {
    batchX = Math.round((w - batchW) / 2);
    batchY = outerH + 44;
    h = batchY + rightH + 2;
  } else {
    batchX = w - batchW;
    h = outerH;
    batchY = Math.max(1, Math.round((outerH - rightH) / 2));
  }
  const batch = { x: batchX + 1, y: batchY, w: batchW - 2, h: batchH };
  const gridX = batch.x + Math.round((batch.w - gridW) / 2);
  const gridY = batch.y + head;
  const modelW = Math.min(200, batch.w - 40);
  const model = {
    x: Math.round(batch.x + (batch.w - modelW) / 2),
    y: batch.y + batch.h + arrowLen,
    w: modelW,
    h: modelH,
  };
  const ax = Math.round(batch.x + batch.w / 2) + 0.5;
  return {
    w,
    h,
    stacked,
    outer,
    lanes,
    strips,
    bandH,
    rows,
    winW,
    batch,
    gridX,
    gridY,
    cellW,
    cellH,
    gap,
    model,
    arrow: [ax, batch.y + batch.h + 2, model.y - 2],
  };
}

const cellX = (g: Geo, k: number) => g.gridX + (k % COLS) * (g.cellW + g.gap);
const cellY = (g: Geo, k: number) =>
  g.gridY + Math.floor(k / COLS) * (g.cellH + g.gap);

/* -------------------------------------------------------------------------- */
/* Drawing the data                                                           */
/* -------------------------------------------------------------------------- */

/** One trace of a regular signal, in [0, 1], at data position t (px). */
function traceValue(kind: Kind, seed: number, t: number): number {
  if (kind === "calcium") {
    // sparse transients: fast rise, slow decay
    let v = 0.08;
    for (let k = Math.floor(t / 22) - 4; k <= Math.floor(t / 22); k++) {
      if (hash2(seed * 17 + 3, k) > 0.4) continue;
      const te = (k + hash2(seed * 17 + 4, k)) * 22;
      const dt = t - te;
      if (dt < 0) continue;
      v +=
        (0.45 + 0.5 * hash2(seed, k)) *
        Math.exp(-dt / 16) *
        Math.min(1, dt / 2.2);
    }
    return Math.min(1, v);
  }
  return clamp(
    0.5 +
      0.24 * valueNoise(t * 0.09, seed * 5 + 1) +
      0.2 * valueNoise(t * 0.55, seed * 5 + 2),
    0,
    1,
  );
}

/**
 * Draw a stretch of a recording's signal into a box. `offset` is where the
 * stretch starts in the recording (px at wall scale) and `scale` how much it
 * is magnified, so a crop shows exactly the data of its window.
 */
function drawSignal(
  ctx: CanvasRenderingContext2D,
  kind: Kind,
  seed: number,
  rows: number,
  x: number,
  y: number,
  w: number,
  h: number,
  offset = 0,
  scale = 1,
) {
  if (w < 2 || h < 3) return;
  if (kind === "spikes") {
    // Spike times on a grid of 4 px bins (at wall scale), at most one per
    // bin and row, so 2 px ticks never merge and rows stay clear.
    ctx.fillStyle = scale > 1.5 ? TICK : WALL_TICK;
    const BIN = 4;
    const rowH = h / rows;
    const tickH = Math.max(3, Math.round(rowH * 0.82));
    const t0 = offset;
    const t1 = offset + w / scale;
    const tw = 2;
    for (let r = 0; r < rows; r++) {
      const base = 0.1 + 0.12 * hash2(seed, r + 50);
      for (let b = Math.floor(t0 / BIN); b <= Math.ceil(t1 / BIN); b++) {
        const burst = Math.max(0, valueNoise(b * 0.2, seed * 7 + r));
        if (hash2(seed * 131 + r, b) >= base + 0.55 * burst * burst) continue;
        const t = b * BIN + 2 * hash2(seed * 37 + r, b); // spike time in bin b
        if (t < t0 || t >= t1 - 1) continue;
        const px = x + (t - t0) * scale;
        ctx.fillRect(
          Math.round(px * 2) / 2,
          Math.round(y + r * rowH + (rowH - tickH) / 2),
          tw,
          tickH,
        );
      }
    }
    return;
  }
  ctx.strokeStyle = TRACE;
  ctx.lineWidth = scale > 1.5 ? 1.2 : 0.9;
  const lanes = rows - 1;
  const laneH = h / lanes;
  const step = scale > 1.5 ? 1 : 1;
  for (let r = 0; r < lanes; r++) {
    ctx.beginPath();
    for (let i = 0; i <= w; i += step) {
      const v = traceValue(kind, seed * 3 + r, offset + i / scale);
      const py = y + r * laneH + laneH - 0.8 - v * (laneH - 1.6);
      if (i === 0) ctx.moveTo(x + i, py);
      else ctx.lineTo(x + i, py);
    }
    ctx.stroke();
  }
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  r: Rect,
  radius: number,
  fill: string | null,
  stroke: string | null,
  lineWidth = 1,
) {
  ctx.beginPath();
  ctx.roundRect(r.x, r.y, r.w, r.h, radius);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

/** Everything that does not move: the boxes, labels and recordings. */
function drawStatic(ctx: CanvasRenderingContext2D, g: Geo) {
  ctx.clearRect(0, 0, g.w, g.h);
  // NestedDataset
  roundRect(ctx, g.outer, 14, BOX, INK, 2);
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = INK;
  ctx.font = `700 ${g.stacked ? 18 : 22}px ${MONO}`;
  const titleX = g.outer.x + (g.stacked ? 11 : 15);
  const titleY = g.stacked ? 30 : 37;
  ctx.fillText("NestedDataset", titleX, titleY);
  const tw = ctx.measureText("NestedDataset").width;
  ctx.font = `400 ${g.stacked ? 12 : 13.5}px ${SANS}`;
  ctx.fillStyle = MUTE;
  ctx.fillText(
    g.stacked
      ? "five datasets as one"
      : "five public datasets behind one Dataset",
    titleX + tw + 12,
    titleY,
  );

  GROUPS.forEach((gr, gi) => {
    const lane = g.lanes[gi];
    const t = KIND_TYPE[gr.kind];
    roundRect(
      ctx,
      { x: lane.x + 0.75, y: lane.y + 0.75, w: lane.w - 1.5, h: lane.h - 1.5 },
      6,
      t.fill,
      INK,
      1.5,
    );
    const lx = lane.x + 12;
    ctx.fillStyle = INK;
    ctx.font = `700 ${g.stacked ? 11.5 : 12.5}px ${MONO}`;
    ctx.fillText(gr.id, lx, lane.y + 18);
    const meta = gr.count ? `${gr.modality} · ${gr.count}` : gr.modality;
    ctx.font = `400 ${g.stacked ? 11 : 12}px ${SANS}`;
    ctx.fillStyle = t.ink;
    if (g.stacked) {
      ctx.fillText(meta, lx, lane.y + 32);
    } else {
      ctx.font = `700 12.5px ${MONO}`;
      const idW = ctx.measureText(gr.id).width;
      ctx.font = `400 12px ${SANS}`;
      ctx.fillText(meta, lx + idW + 12, lane.y + 18);
    }
  });

  for (const s of g.strips) {
    // a white band on the pastel lane; its ragged right end is where the
    // recording stops
    roundRect(ctx, { x: s.x, y: s.y, w: s.len, h: g.bandH }, 3, "#fff", null);
    drawSignal(
      ctx,
      s.kind,
      s.seed,
      g.rows,
      s.x + 2,
      s.y + 2,
      s.len - 4,
      g.bandH - 4,
    );
  }

  // batch box, arrow and model
  roundRect(ctx, g.batch, 10, PINK, INK, 2);
  ctx.fillStyle = INK;
  ctx.font = `700 ${g.stacked ? 16 : 18}px ${MONO}`;
  const bx = g.batch.x + (g.stacked ? 12 : 16);
  const by = g.batch.y + (g.stacked ? 26 : 30);
  ctx.fillText("batch", bx, by);
  const bw = ctx.measureText("batch").width;
  ctx.font = `400 ${g.stacked ? 11.5 : 12.5}px ${SANS}`;
  ctx.fillStyle = MUTE;
  ctx.fillText("from one DataLoader", bx + bw + 10, by);
}

/* -------------------------------------------------------------------------- */
/* The animation                                                              */
/* -------------------------------------------------------------------------- */

interface Sample {
  strip: number;
  x: number; // window start, px from the strip's start
  cell: number;
  t0: number; // when it was picked
  batch: number;
}

interface Sim {
  t: number;
  nextSpawn: number;
  batch: number; // the batch being filled
  filled: number; // its cells claimed so far
  live: Sample[]; // samples still on screen
  cells: (Sample | null)[];
  sentAt: number | null;
  rng: () => number;
}

function newSim(): Sim {
  return {
    t: 0,
    nextSpawn: 0.2,
    batch: 0,
    filled: 0,
    live: [],
    cells: new Array(BATCH).fill(null),
    sentAt: null,
    rng: mulberry32(2026),
  };
}

const lands = (s: Sample) => s.t0 + OPEN_S + FLY_S;

/** Like a random sampler over all recordings: proportional to length. */
function pickWindow(sim: Sim, g: Geo): { strip: number; x: number } {
  const room = g.strips.map((s) => Math.max(0, s.len - g.winW - 6));
  let r = sim.rng() * room.reduce((a, b) => a + b, 0);
  for (let i = 0; i < room.length; i++) {
    if (r < room[i]) return { strip: i, x: Math.round(r) + 3 };
    r -= room[i];
  }
  return { strip: 0, x: 3 };
}

function step(sim: Sim, g: Geo, dt: number) {
  sim.t += dt;
  const t = sim.t;
  while (t >= sim.nextSpawn && sim.filled < BATCH) {
    const { strip, x } = pickWindow(sim, g);
    sim.live.push({
      strip,
      x,
      cell: sim.filled,
      t0: sim.nextSpawn,
      batch: sim.batch,
    });
    sim.filled++;
    sim.nextSpawn += SPAWN_S * (0.6 + 0.8 * sim.rng());
  }
  for (const s of sim.live) {
    if (t >= lands(s) && sim.cells[s.cell] !== s) {
      const prev = sim.cells[s.cell];
      if (!prev || prev.batch < s.batch) sim.cells[s.cell] = s;
    }
  }
  if (sim.filled >= BATCH) {
    const mine = sim.live.filter((s) => s.batch === sim.batch);
    const last = Math.max(...mine.map(lands));
    if (t >= last + HOLD_S) {
      sim.sentAt = t;
      sim.batch++;
      sim.filled = 0;
      sim.nextSpawn = t + 0.3;
    }
  }
  if (sim.sentAt !== null && t > sim.sentAt + SEND_S) sim.sentAt = null;
  const keep = new Set(sim.cells);
  sim.live = sim.live.filter(
    (s) => keep.has(s) || t < lands(s) + MARK_S + FADE_S,
  );
}

function drawCrop(ctx: CanvasRenderingContext2D, g: Geo, s: Sample, r: Rect) {
  const strip = g.strips[s.strip];
  ctx.fillStyle = KIND_TYPE[strip.kind].fill;
  ctx.fillRect(r.x, r.y, r.w, r.h);
  const inset = r.h * 0.125; // as in the wall bands
  ctx.save();
  ctx.beginPath();
  ctx.rect(r.x, r.y, r.w, r.h);
  ctx.clip();
  drawSignal(
    ctx,
    strip.kind,
    strip.seed,
    g.rows,
    r.x,
    r.y + inset,
    r.w,
    r.h - 2 * inset,
    s.x - 2, // the strip's signal starts 2px into the band
    r.w / g.winW,
  );
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.strokeRect(
    Math.round(r.x) + 0.5,
    Math.round(r.y) + 0.5,
    Math.round(r.w) - 1,
    Math.round(r.h) - 1,
  );
}

function drawFrame(
  ctx: CanvasRenderingContext2D,
  g: Geo,
  sim: Sim,
  base: HTMLCanvasElement,
  reduced: boolean,
) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.drawImage(base, 0, 0);
  ctx.restore();
  const t = sim.t;

  // Windows on the wall: they open, stay while the crop travels, then fade.
  ctx.setLineDash([3, 2]);
  for (const s of sim.live) {
    const age = t - s.t0;
    if (age < 0) continue;
    const fade = reduced
      ? 1
      : 1 - clamp((t - lands(s) - MARK_S) / FADE_S, 0, 1);
    if (fade <= 0) continue;
    const strip = g.strips[s.strip];
    const open = reduced ? 1 : ease(age / OPEN_S);
    const w = Math.max(1, g.winW * open);
    const x = strip.x + s.x + (g.winW - w) / 2;
    ctx.globalAlpha = fade;
    ctx.fillStyle = WINDOW_TINT;
    ctx.globalAlpha = fade * 0.5;
    ctx.fillRect(x, strip.y - 3, w, g.bandH + 6);
    ctx.globalAlpha = fade;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1;
    ctx.strokeRect(
      Math.round(x) + 0.5,
      strip.y - 2.5,
      Math.max(1, Math.round(w) - 1),
      g.bandH + 5,
    );
  }
  ctx.globalAlpha = 1;
  ctx.setLineDash([]);

  // The batch: the last one stays, dimmed, until new crops replace it.
  const sendP =
    sim.sentAt === null ? 1 : clamp((t - sim.sentAt) / SEND_S, 0, 1);
  for (let k = 0; k < BATCH; k++) {
    const x = cellX(g, k);
    const y = cellY(g, k);
    const s = sim.cells[k];
    if (!s) {
      ctx.fillStyle = "rgba(255,255,255,0.7)";
      ctx.fillRect(x, y, g.cellW, g.cellH);
      ctx.strokeStyle = "rgba(17,19,24,0.22)";
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, g.cellW - 1, g.cellH - 1);
      continue;
    }
    const current = s.batch === sim.batch;
    let alpha = current ? 1 : 0.32;
    if (!current && sim.sentAt !== null && s.batch === sim.batch - 1)
      alpha = 1 - 0.68 * ease(sendP);
    ctx.fillStyle = "#fff";
    ctx.fillRect(x, y, g.cellW, g.cellH);
    ctx.globalAlpha = alpha;
    drawCrop(ctx, g, s, { x, y, w: g.cellW, h: g.cellH });
    ctx.globalAlpha = 1;
  }

  // Counter: how full the batch being filled is.
  // While a full batch is on its way to the model, it still counts as full.
  const landed =
    sim.sentAt !== null && t - sim.sentAt < SEND_S * 0.6
      ? BATCH
      : sim.cells.filter((c) => c && c.batch === sim.batch).length;
  ctx.font = `500 ${g.stacked ? 11.5 : 12.5}px ${MONO}`;
  ctx.textAlign = "right";
  ctx.fillStyle = INK;
  ctx.fillText(
    `${String(landed).padStart(2, "\u2007")} / ${BATCH}`,
    g.batch.x + g.batch.w - (g.stacked ? 12 : 16),
    g.batch.y + (g.stacked ? 26 : 30),
  );
  ctx.textAlign = "left";

  // As a batch leaves, the box pulses once.
  const glow = sim.sentAt === null ? 0 : Math.sin(Math.PI * sendP);
  if (glow > 0) {
    ctx.strokeStyle = `rgba(17,19,24,${0.9 * glow})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(
      g.batch.x - 4,
      g.batch.y - 4,
      g.batch.w + 8,
      g.batch.h + 8,
      13,
    );
    ctx.stroke();
  }

  // batch -> model
  const [ax, ay0, ay1] = g.arrow;
  ctx.strokeStyle = INK;
  ctx.fillStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(ax, ay0);
  ctx.lineTo(ax, ay1 - 7);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(ax - 5, ay1 - 8);
  ctx.lineTo(ax + 5, ay1 - 8);
  ctx.lineTo(ax, ay1);
  ctx.closePath();
  ctx.fill();
  if (sim.sentAt !== null) {
    const p = ease(sendP);
    const my = ay0 + (ay1 - ay0 - 12) * p;
    ctx.globalAlpha = 1 - p * p;
    ctx.fillStyle = PINK;
    ctx.fillRect(ax - 9, my, 18, 7);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1;
    ctx.strokeRect(ax - 8.5, my + 0.5, 17, 6);
    ctx.globalAlpha = 1;
  }
  const m = g.model;
  const hit =
    sim.sentAt === null
      ? 0
      : Math.sin(Math.PI * clamp(sendP * 1.3 - 0.3, 0, 1));
  roundRect(
    ctx,
    m,
    8,
    hit > 0
      ? `rgb(${239 - 22 * hit},${239 - 22 * hit},${239 - 20 * hit})`
      : GRAY_FILL,
    GRAY_LINE,
    1.5,
  );
  ctx.font = `600 ${g.stacked ? 12.5 : 13.5}px ${MONO}`;
  ctx.fillStyle = GRAY_TEXT;
  ctx.textAlign = "center";
  ctx.fillText("model(**batch)", m.x + m.w / 2, m.y + m.h / 2 + 4.5);
  ctx.textAlign = "left";

  // Crops in flight: the crop itself, easing from its window into its cell.
  for (const s of sim.live) {
    const age = t - s.t0 - OPEN_S;
    if (age < 0 || t >= lands(s)) continue;
    const p = ease(age / FLY_S);
    const strip = g.strips[s.strip];
    const x0 = strip.x + s.x;
    const y0 = strip.y;
    const x1 = cellX(g, s.cell);
    const y1 = cellY(g, s.cell);
    const u = p;
    const v = 1 - u;
    let x: number;
    let y: number;
    if (g.stacked) {
      // leave downwards, arrive from above
      const dy = y1 - y0;
      x =
        v * v * v * x0 +
        3 * v * v * u * x0 +
        3 * v * u * u * x1 +
        u * u * u * x1;
      y =
        v * v * v * y0 +
        3 * v * v * u * (y0 + dy * 0.4) +
        3 * v * u * u * (y1 - dy * 0.3) +
        u * u * u * y1;
    } else {
      // leave to the right, arrive from the left
      const dx = x1 - x0;
      x =
        v * v * v * x0 +
        3 * v * v * u * (x0 + dx * 0.45) +
        3 * v * u * u * (x1 - dx * 0.35) +
        u * u * u * x1;
      y =
        v * v * v * y0 +
        3 * v * v * u * y0 +
        3 * v * u * u * y1 +
        u * u * u * y1;
    }
    // grow early, so the crop is recognizable for most of its trip
    const grow = 1 - Math.pow(1 - clamp(age / (FLY_S * 0.5), 0, 1), 3);
    const w = g.winW + (g.cellW - g.winW) * grow;
    const h = g.bandH + (g.cellH - g.bandH) * grow;
    drawCrop(ctx, g, s, { x, y, w, h });
  }
}

/* -------------------------------------------------------------------------- */

/** The newest sample's nested id, for the readout under the figure. */
function newestOf(sim: Sim): Sample | null {
  return sim.live.reduce<Sample | null>(
    (a, b) => (b.t0 <= sim.t && (!a || b.t0 > a.t0) ? b : a),
    null,
  );
}

function WallFigure() {
  const [wrapRef, width] = useElementWidth<HTMLDivElement>();
  const [viewRef, animate, reduced] = useShouldAnimate<HTMLDivElement>({
    threshold: 0.05,
  });
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const baseRef = useRef<HTMLCanvasElement | null>(null);
  const simRef = useRef<Sim>(newSim());
  const newestRef = useRef<HTMLSpanElement | null>(null);
  const shown = useRef<Sample | null>(null);
  const geo = useMemo(() => (width > 0 ? computeGeo(width) : null), [width]);

  const showNewest = useCallback((g: Geo, sim: Sim) => {
    const s = newestOf(sim);
    if (!s || s === shown.current || !newestRef.current) return;
    shown.current = s;
    newestRef.current.textContent = `"${g.strips[s.strip].id}"`;
  }, []);

  useEffect(() => {
    if (!geo) return;
    let cancelled = false;
    const build = () => {
      if (cancelled || !canvasRef.current) return;
      const base = document.createElement("canvas");
      const bctx = setupCanvas(base, geo.w, geo.h);
      if (bctx) drawStatic(bctx, geo);
      baseRef.current = base;
      ctxRef.current = setupCanvas(canvasRef.current, geo.w, geo.h);
      const sim = newSim();
      if (reduced) {
        // A full batch, with every window it came from marked on the wall.
        for (let k = 0; k < BATCH; k++) {
          const { strip, x } = pickWindow(sim, geo);
          const s = { strip, x, cell: k, t0: -10, batch: 0 };
          sim.live.push(s);
          sim.cells[k] = s;
        }
        sim.filled = BATCH;
      } else {
        // Start mid-stream: one batch sent, the next one under way.
        for (let i = 0; i < 230; i++) step(sim, geo, 0.1);
      }
      simRef.current = sim;
      if (ctxRef.current) drawFrame(ctxRef.current, geo, sim, base, reduced);
      showNewest(geo, sim);
    };
    document.fonts.ready.then(build);
    return () => {
      cancelled = true;
    };
  }, [geo, reduced, showNewest]);

  useAnimationFrame((dt) => {
    if (!geo || !ctxRef.current || !baseRef.current) return;
    step(simRef.current, geo, dt);
    drawFrame(ctxRef.current, geo, simRef.current, baseRef.current, false);
    showNewest(geo, simRef.current);
  }, !!geo && animate);

  return (
    <div ref={viewRef}>
      <div ref={wrapRef} className="w-full" style={{ height: geo?.h ?? 520 }}>
        <canvas ref={canvasRef} aria-hidden className="block" />
        <p className="sr-only">
          An animation: a NestedDataset holds recordings from five public
          datasets (three spiking, one calcium imaging, one iEEG). Windows of
          equal length open at random across all of them, and each window's crop
          moves into a batch of 32, which then goes to the model.
        </p>
      </div>
      <p className="mt-4 font-mono text-[12px] leading-[1.6] break-words text-mute sm:text-[12.5px]">
        newest sample{" "}
        <span ref={newestRef} className="text-ink">
          "PerichMillerPopulation2018/{PERICH_SESSIONS[0]}"
        </span>
      </p>
    </div>
  );
}

export default WallFigure;
