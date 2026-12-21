// The big picture: a wall of recordings from five public datasets behind one
// `NestedDataset`, a sampler that opens equal-length windows across all of
// them while training runs, the crops travelling into one batch of 32, and
// the batch going on to the model.
//
// Ported from the "One picture" attempt (same repository): layout, simulation
// and drawing for the multi-dataset figure.

import { INK, MUTE, TRACE, TYPES, WINDOW_TINT } from "../../lib/colors";
import { PERICH_SESSIONS } from "../../lib/content";
import { hash2, mulberry32, uniform, valueNoise } from "../../lib/random";

const MONO = "'JetBrains Mono', ui-monospace, monospace";
const SANS = "Inter, ui-sans-serif, system-ui, sans-serif";

/* -------------------------------------------------------------------------- */
/* The datasets                                                               */
/* -------------------------------------------------------------------------- */

export type Kind = "spikes" | "calcium" | "ieeg";

export interface Group {
  id: string; // brainset id
  cls: string; // Dataset class (the nested name, with a list of datasets)
  modality: string;
  count?: string; // documented size, when there is one
  kind: Kind;
}

export const GROUPS: Group[] = [
  {
    id: "perich_miller_population_2018",
    cls: "PerichMillerPopulation2018",
    modality: "spiking",
    count: "111 recordings",
    kind: "spikes",
  },
  {
    id: "churchland_shenoy_neural_2012",
    cls: "ChurchlandShenoyNeural2012",
    modality: "spiking",
    count: "10 recordings",
    kind: "spikes",
  },
  {
    id: "odoherty_sabes_nonhuman_2017",
    cls: "OdohertySabesNonhuman2017",
    modality: "spiking",
    count: "47 recordings",
    kind: "spikes",
  },
  {
    id: "allen_visual_coding_ophys_2016",
    cls: "AllenVisualCodingOphys2016",
    modality: "calcium imaging",
    count: "1,334 sessions",
    kind: "calcium",
  },
  {
    id: "kochi_visualnaming_ds006914",
    cls: "KochiVisualNamingDS006914",
    modality: "iEEG",
    kind: "ieeg",
  },
];

const typeOf = (k: Kind) => (k === "spikes" ? TYPES.irregular : TYPES.regular);

export const BATCH = 32;

/* -------------------------------------------------------------------------- */
/* Layout                                                                     */
/* -------------------------------------------------------------------------- */

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Band extends Box {
  group: number;
  kind: Kind;
  seed: number;
  id: string; // the recording id NestedDataset gives it
}

export interface Lane {
  box: Box;
  group: Group;
  bands: Band[];
}

export interface Geo {
  w: number;
  h: number;
  phone: boolean;
  wall: Box;
  lanes: Lane[];
  bands: Band[];
  rows: number; // spike rows per band
  winW: number; // a window's width on the wall (px)
  sampler: Box;
  batch: Box;
  model: Box;
  cols: number;
  gridRows: number;
  cellW: number;
  cellH: number;
  gap: number;
  gridX: number;
  gridY: number;
  readoutY: number;
}

function makeBands(
  lanes: { box: Box; group: Group; gi: number }[],
  nb: number,
  bandsX: (l: Box) => number,
  bandsW: (l: Box) => number,
  bandsTop: (l: Box) => number,
  pitch: number,
  bandH: number,
): Lane[] {
  const rng = mulberry32(7);
  return lanes.map(({ box, group, gi }) => {
    const longest = Math.floor(rng() * nb);
    const bands: Band[] = [];
    for (let i = 0; i < nb; i++) {
      const frac = i === longest ? 1 : uniform(rng, 0.5, 0.95);
      const w = Math.round(bandsW(box) * frac);
      bands.push({
        x: Math.round(bandsX(box)),
        y: Math.round(bandsTop(box) + i * pitch),
        w,
        h: bandH,
        group: gi,
        kind: group.kind,
        seed: gi * 100 + i,
        id:
          gi === 0
            ? PERICH_SESSIONS[(i * 13 + 5) % PERICH_SESSIONS.length]
            : "…",
      });
    }
    return { box, group, bands };
  });
}

/** Wide screens: the wall on the left; sampler, batch and model on the right. */
function wideGeo(W: number, H: number): Geo {
  const R = Math.round(Math.min(340, Math.max(280, W * 0.29)));
  const G = Math.round(Math.min(116, Math.max(84, W * 0.085)));
  const WW = W - R - G;
  const wall = { x: 1, y: 1, w: WW - 2, h: H - 2 };
  const lanesTop = 50;
  const readoutH = 32;
  const laneGap = 7;
  const n = GROUPS.length;
  const laneH = (H - lanesTop - readoutH - (n - 1) * laneGap) / n;
  const inner = laneH - 14;
  const nb = Math.max(2, Math.min(4, Math.floor(inner / 19)));
  const pitch = inner / nb;
  const bandH = Math.max(12, Math.min(19, Math.round(pitch - 4)));
  const labelCol = 232;
  const lanes = GROUPS.map((group, gi) => ({
    gi,
    group,
    box: {
      x: 14,
      y: Math.round(lanesTop + gi * (laneH + laneGap)),
      w: WW - 28,
      h: Math.round(laneH),
    },
  }));
  const L = makeBands(
    lanes,
    nb,
    (l) => l.x + labelCol,
    (l) => l.w - labelCol - 14,
    (l) => l.y + 7 + (pitch - bandH) / 2,
    pitch,
    bandH,
  );

  // The right column.
  const x0 = WW + G;
  const sampler = { x: x0, y: 1, w: R - 1, h: 56 };
  const model = { x: x0, y: H - 53, w: R - 1, h: 52 };
  const cols = 4;
  const gridRows = 8;
  const gap = 4;
  const cellW = Math.floor((R - 30 - (cols - 1) * gap) / cols);
  const room = model.y - (sampler.y + sampler.h) - 2 * 30; // arrows
  const maxGridH = room - 46 - 14;
  const cellH = Math.max(
    18,
    Math.min(
      Math.round(cellW / 1.9),
      Math.floor((maxGridH - (gridRows - 1) * gap) / gridRows),
    ),
  );
  const gridH = gridRows * cellH + (gridRows - 1) * gap;
  const batchH = 46 + gridH + 14;
  const free = model.y - (sampler.y + sampler.h);
  const batch = {
    x: x0,
    y: Math.round(sampler.y + sampler.h + (free - batchH) / 2),
    w: R - 1,
    h: batchH,
  };
  const winW = Math.round((bandH * cellW) / cellH);
  return {
    w: W,
    h: H,
    phone: false,
    wall,
    lanes: L,
    bands: L.flatMap((l) => l.bands),
    rows: bandH >= 15 ? 3 : 2,
    winW,
    sampler,
    batch,
    model,
    cols,
    gridRows,
    cellW,
    cellH,
    gap,
    gridX: batch.x + 15,
    gridY: batch.y + 46,
    readoutY: H - 13,
  };
}

/** Phones: sampler, wall, batch and model, top to bottom. */
function phoneGeo(W: number): Geo {
  const sampler = { x: 1, y: 1, w: W - 2, h: 52 };
  const wallY = sampler.y + sampler.h + 30;
  const lanesTop = wallY + 44;
  const laneGap = 6;
  const nb = 2;
  const pitch = 16;
  const bandH = 11;
  const labelH = 34;
  const laneH = labelH + nb * pitch + 6;
  const lanes = GROUPS.map((group, gi) => ({
    gi,
    group,
    box: { x: 10, y: lanesTop + gi * (laneH + laneGap), w: W - 20, h: laneH },
  }));
  const L = makeBands(
    lanes,
    nb,
    (l) => l.x + 10,
    (l) => l.w - 20,
    (l) => l.y + labelH + (pitch - bandH) / 2,
    pitch,
    bandH,
  );
  const lanesBottom = lanesTop + GROUPS.length * (laneH + laneGap) - laneGap;
  const wall = { x: 1, y: wallY, w: W - 2, h: lanesBottom + 62 - wallY };
  const cols = 8;
  const gridRows = 4;
  const gap = 3;
  const cellW = Math.floor((W - 24 - (cols - 1) * gap) / cols);
  const cellH = Math.round(cellW / 1.75);
  const gridH = gridRows * cellH + (gridRows - 1) * gap;
  const batch = { x: 1, y: wall.y + wall.h + 36, w: W - 2, h: 44 + gridH + 12 };
  const model = { x: 1, y: batch.y + batch.h + 32, w: W - 2, h: 46 };
  return {
    w: W,
    h: model.y + model.h + 1,
    phone: true,
    wall,
    lanes: L,
    bands: L.flatMap((l) => l.bands),
    rows: 2,
    winW: Math.round((bandH * cellW) / cellH),
    sampler,
    batch,
    model,
    cols,
    gridRows,
    cellW,
    cellH,
    gap,
    gridX: batch.x + 11,
    gridY: batch.y + 44,
    readoutY: wall.y + wall.h - 26,
  };
}

export function computeGeo(W: number, H: number): Geo {
  return W < 760 ? phoneGeo(W) : wideGeo(W, H);
}

export const cellX = (g: Geo, k: number) =>
  g.gridX + (k % g.cols) * (g.cellW + g.gap);
export const cellY = (g: Geo, k: number) =>
  g.gridY + Math.floor(k / g.cols) * (g.cellH + g.gap);

/* -------------------------------------------------------------------------- */
/* Synthetic signals, as pure functions of position along a recording          */
/* -------------------------------------------------------------------------- */

/** One trace of a regular signal, in [0, 1], at position t (wall px). */
function traceValue(kind: Kind, seed: number, t: number): number {
  if (kind === "calcium") {
    // sparse transients: fast rise, slow decay
    let v = 0.05 + 0.04 * valueNoise(t * 0.3, seed);
    for (let k = Math.floor(t / 16) - 6; k <= Math.floor(t / 16); k++) {
      if (hash2(seed * 17 + 3, k) > 0.3) continue;
      const te = (k + hash2(seed * 17 + 4, k)) * 16;
      const dt = t - te;
      if (dt < 0) continue;
      v +=
        (0.3 + 0.7 * hash2(seed, k)) *
        Math.exp(-dt / (10 + 12 * hash2(seed + 9, k))) *
        Math.min(1, dt / 1.5);
    }
    return Math.min(1, v);
  }
  return Math.min(
    1,
    Math.max(
      0,
      0.5 +
        0.28 * valueNoise(t * 0.07, seed * 5 + 1) +
        0.2 * valueNoise(t * 0.55, seed * 5 + 2),
    ),
  );
}

const SPIKE_INK = "#30343b";

/**
 * Draw a stretch of a recording into a box. `offset` is where the stretch
 * starts in the recording (wall px) and `scale` how much it is magnified, so
 * a crop shows exactly the data of its window.
 */
function drawSignal(
  ctx: CanvasRenderingContext2D,
  kind: Kind,
  seed: number,
  rows: number,
  b: Box,
  offset = 0,
  scale = 1,
) {
  if (b.w < 1 || b.h < 2) return;
  if (kind === "spikes") {
    ctx.fillStyle = SPIKE_INK;
    const rowH = b.h / rows;
    const tickH = Math.max(1.5, rowH - 1.5);
    const i0 = Math.floor(offset);
    const i1 = Math.ceil(offset + b.w / scale);
    for (let r = 0; r < rows; r++) {
      const rate = 0.035 + 0.08 * hash2(seed, r + 50);
      const ty = b.y + r * rowH + (rowH - tickH) / 2;
      const fires = (i: number) => {
        const burst = 0.5 + 0.5 * valueNoise(i * 0.05, seed * 7 + r);
        return hash2(seed * 131 + r, i) < rate + 0.28 * burst * burst * burst;
      };
      for (let i = i0; i < i1; i++) {
        // a refractory period: never two spikes a pixel apart
        if (fires(i) && !fires(i - 1)) {
          const px = Math.round(b.x + (i - offset) * scale);
          if (px < b.x || px >= b.x + b.w) continue;
          ctx.fillRect(px, ty, 1, tickH);
        }
      }
    }
    return;
  }
  ctx.strokeStyle = TRACE;
  ctx.lineWidth = 1;
  ctx.lineJoin = "round";
  const lanes = rows;
  const laneH = b.h / lanes;
  for (let r = 0; r < lanes; r++) {
    ctx.beginPath();
    for (let i = 0; i <= b.w; i++) {
      const v = traceValue(kind, seed * 3 + r, offset + i / scale);
      const py = b.y + r * laneH + laneH - 0.75 - v * (laneH - 1.5);
      if (i === 0) ctx.moveTo(b.x + i, py);
      else ctx.lineTo(b.x + i, py);
    }
    ctx.stroke();
  }
}

/* -------------------------------------------------------------------------- */
/* Drawing helpers                                                            */
/* -------------------------------------------------------------------------- */

function roundRect(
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

function arrow(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color = INK,
) {
  const a = Math.atan2(y1 - y0, x1 - x0);
  const hl = 8;
  const hw = 4;
  const bx = x1 - hl * Math.cos(a);
  const by = y1 - hl * Math.sin(a);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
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

function text(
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

export const MODEL_FILL = "#efefef";
export const MODEL_LINE = "#9aa0a8";
const BOX_FILL = "#f8f8f8";
const CELL_EMPTY = "rgba(255,255,255,0.55)";

/** Everything that does not move: boxes, lanes, recordings, labels, arrows. */
export function drawStatic(ctx: CanvasRenderingContext2D, g: Geo) {
  // NestedDataset
  roundRect(ctx, g.wall, 14, BOX_FILL, INK, 2);
  const tx = g.wall.x + (g.phone ? 12 : 16);
  const ty = g.wall.y + (g.phone ? 27 : 31);
  const tw = text(
    ctx,
    "NestedDataset",
    tx,
    ty,
    `700 ${g.phone ? 16 : 19}px ${MONO}`,
    INK,
  );
  text(
    ctx,
    g.phone
      ? "recordings, stored whole"
      : "five datasets, recordings stored whole",
    tx + tw + 12,
    ty - (g.phone ? 0 : 1),
    `400 ${g.phone ? 12 : 13.5}px ${SANS}`,
    MUTE,
  );

  for (const lane of g.lanes) {
    const t = typeOf(lane.group.kind);
    roundRect(ctx, lane.box, 6, t.fill, INK, 1.5);
    const lx = lane.box.x + (g.phone ? 10 : 12);
    if (g.phone) {
      text(ctx, lane.group.id, lx, lane.box.y + 15, `700 10.5px ${MONO}`, INK);
      const mw = text(
        ctx,
        lane.group.modality,
        lx,
        lane.box.y + 29,
        `400 10.5px ${MONO}`,
        t.ink,
      );
      if (lane.group.count)
        text(
          ctx,
          lane.group.count,
          lx + mw + 8,
          lane.box.y + 29,
          `400 11px ${SANS}`,
          MUTE,
        );
    } else {
      const tight = lane.box.h < 62;
      const y1 = lane.box.y + (tight ? 20 : 21);
      text(ctx, lane.group.id, lx, y1, `700 12px ${MONO}`, INK);
      const mw = text(
        ctx,
        lane.group.modality,
        lx,
        y1 + 16,
        `400 11px ${MONO}`,
        t.ink,
      );
      if (lane.group.count) {
        if (tight)
          text(
            ctx,
            lane.group.count,
            lx + mw + 10,
            y1 + 16,
            `400 11.5px ${SANS}`,
            MUTE,
          );
        else
          text(ctx, lane.group.count, lx, y1 + 32, `400 11.5px ${SANS}`, MUTE);
      }
    }
    for (const b of lane.bands) {
      roundRect(ctx, b, 2.5, "rgba(255,255,255,0.78)", null);
      drawSignal(ctx, b.kind, b.seed, g.rows, {
        x: b.x + 2,
        y: b.y + 1.5,
        w: b.w - 4,
        h: b.h - 3,
      });
      roundRect(ctx, b, 2.5, null, "rgba(17,19,24,0.42)", 1);
    }
  }

  // Sampler
  roundRect(ctx, g.sampler, 10, TYPES.irregular.fill, INK, 2);
  const sx = g.sampler.x + (g.phone ? 12 : 15);
  text(ctx, "sampler", sx, g.sampler.y + 24, `700 15px ${MONO}`, INK);
  text(
    ctx,
    "picks windows while training runs",
    sx,
    g.sampler.y + 43,
    `400 12.5px ${SANS}`,
    MUTE,
  );
  if (!g.phone) {
    text(
      ctx,
      "window_length=1.0",
      g.sampler.x + g.sampler.w - 14,
      g.sampler.y + 24,
      `400 11px ${MONO}`,
      MUTE,
      "right",
    );
  }

  // Batch (its title row; the cells are drawn every frame)
  roundRect(ctx, g.batch, 10, TYPES.interval.fill, INK, 2);
  const bx = g.batch.x + (g.phone ? 12 : 15);
  const bw = text(ctx, "batch", bx, g.batch.y + 27, `700 15px ${MONO}`, INK);
  // The subtitle, shortened when the counter needs the room.
  ctx.font = `400 12.5px ${SANS}`;
  const room = g.batch.x + g.batch.w - 15 - 64 - (bx + bw + 10);
  const sub = ["one batch, many datasets", "one batch"].find(
    (t) => ctx.measureText(t).width <= room,
  );
  if (sub) text(ctx, sub, bx + bw + 10, g.batch.y + 27, ctx.font, MUTE);

  // Arrows
  if (g.phone) {
    const cx = Math.round(g.w / 2);
    arrow(ctx, cx, g.sampler.y + g.sampler.h + 2, cx, g.wall.y - 2);
    arrow(ctx, cx, g.wall.y + g.wall.h + 2, cx, g.batch.y - 2);
  } else {
    const sy = Math.round(g.sampler.y + g.sampler.h / 2) + 0.5;
    arrow(ctx, g.sampler.x - 2, sy, g.wall.x + g.wall.w + 3, sy);
    const by = Math.round(g.batch.y + g.batch.h / 2) + 0.5;
    arrow(ctx, g.wall.x + g.wall.w + 3, by, g.batch.x - 2, by);
  }
}

/* -------------------------------------------------------------------------- */
/* The simulation (ported from round one's multi-dataset figure)              */
/* -------------------------------------------------------------------------- */

const SPAWN_S = 0.36; // a new window about this often
const OPEN_S = 0.35; // a window opens on its recording
const FLY_S = 1.35; // ... then its crop travels to its cell
const MARK_S = 1.7; // the window stays marked on the wall this long
const HOLD_S = 0.35; // a full batch waits this long
const SEND_S = 1.1; // ... then goes to the model

export interface Sample {
  band: number;
  x: number; // window offset along its recording (px)
  cell: number;
  t0: number; // when it was picked
  batch: number;
}

export interface Sim {
  t: number;
  nextSpawn: number;
  batch: number; // the batch being filled
  filled: number; // its cells claimed so far
  live: Sample[]; // windows, flights and cells still on screen
  cells: (Sample | null)[];
  sentAt: number | null;
  rng: () => number;
}

export function newSim(): Sim {
  return {
    t: 0,
    nextSpawn: 0.3,
    batch: 0,
    filled: 0,
    live: [],
    cells: new Array(BATCH).fill(null),
    sentAt: null,
    rng: mulberry32(2024),
  };
}

const easeIO = (p: number) =>
  p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const lands = (s: Sample) => s.t0 + OPEN_S + FLY_S;

function pickWindow(sim: Sim, g: Geo): { band: number; x: number } {
  // Like a random sampler over all recordings: proportional to length.
  // Windows that are still on screen are not picked twice.
  const room = g.bands.map((b) => Math.max(0, b.w - g.winW - 4));
  const total = room.reduce((a, b) => a + b, 0);
  for (let attempt = 0; attempt < 8; attempt++) {
    let r = sim.rng() * total;
    for (let i = 0; i < room.length; i++) {
      if (r < room[i]) {
        const x = Math.round(r) + 2;
        const clash = sim.live.some(
          (s) =>
            s.band === i &&
            Math.abs(s.x - x) < g.winW + 6 &&
            sim.t < lands(s) + MARK_S,
        );
        if (!clash || attempt === 7) return { band: i, x };
        break;
      }
      r -= room[i];
    }
  }
  return { band: 0, x: 2 };
}

export function step(sim: Sim, g: Geo, dt: number) {
  sim.t += dt;
  const t = sim.t;

  while (t >= sim.nextSpawn && sim.filled < BATCH) {
    const { band, x } = pickWindow(sim, g);
    sim.live.push({
      band,
      x,
      cell: sim.filled,
      t0: sim.nextSpawn,
      batch: sim.batch,
    });
    sim.filled++;
    sim.nextSpawn += SPAWN_S * (0.7 + 0.6 * sim.rng());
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
      sim.nextSpawn = t + 0.05;
    }
  }
  if (sim.sentAt !== null && t > sim.sentAt + SEND_S) sim.sentAt = null;

  const keep = new Set(sim.cells);
  sim.live = sim.live.filter((s) => keep.has(s) || t < lands(s) + MARK_S);
}

/** A state a few seconds into the second batch, so a first frame explains. */
export function warmSim(g: Geo): Sim {
  const sim = newSim();
  for (let i = 0; i < 205; i++) step(sim, g, 0.1);
  return sim;
}

/** For reduced motion: one full batch, with every window it came from. */
export function stillSim(g: Geo): Sim {
  const sim = newSim();
  for (let k = 0; k < BATCH; k++) {
    const { band, x } = pickWindow(sim, g);
    const s = { band, x, cell: k, t0: -OPEN_S - FLY_S, batch: 0 };
    sim.live.push(s);
    sim.cells[k] = s;
  }
  sim.filled = BATCH;
  return sim;
}

/** The newest window on the wall, for the readout. */
export function newest(sim: Sim): Sample | null {
  return sim.live.reduce<Sample | null>(
    (a, b) => (b.t0 <= sim.t && (!a || b.t0 > a.t0) ? b : a),
    null,
  );
}

/* -------------------------------------------------------------------------- */
/* Drawing what moves                                                         */
/* -------------------------------------------------------------------------- */

function drawCrop(
  ctx: CanvasRenderingContext2D,
  g: Geo,
  s: Sample,
  b: Box,
  alpha: number,
) {
  const band = g.bands[s.band];
  ctx.save();
  ctx.globalAlpha = alpha;
  roundRect(ctx, b, 2, typeOf(band.kind).fill, null);
  const m = (b.w - 4) / (g.winW - 4);
  drawSignal(
    ctx,
    band.kind,
    band.seed,
    g.rows,
    { x: b.x + 2, y: b.y + 2, w: b.w - 4, h: b.h - 4 },
    s.x + 2,
    m,
  );
  roundRect(ctx, b, 2, null, INK, 1);
  ctx.restore();
}

export interface FrameOptions {
  flights?: boolean;
  readouts?: boolean;
}

/**
 * Phones: crops fly down across the lanes, so the labels they pass are drawn
 * again on top, each on a plate of its own background.
 */
function phoneLabelsOnTop(
  ctx: CanvasRenderingContext2D,
  g: Geo,
  count: string,
) {
  for (const lane of g.lanes) {
    const t = typeOf(lane.group.kind);
    const lx = lane.box.x + 10;
    ctx.font = `700 10.5px ${MONO}`;
    const iw = ctx.measureText(lane.group.id).width;
    ctx.fillStyle = t.fill;
    ctx.fillRect(lx - 3, lane.box.y + 3, iw + 6, 30);
    text(ctx, lane.group.id, lx, lane.box.y + 15, `700 10.5px ${MONO}`, INK);
    const mw = text(
      ctx,
      lane.group.modality,
      lx,
      lane.box.y + 29,
      `400 10.5px ${MONO}`,
      t.ink,
    );
    if (lane.group.count)
      text(
        ctx,
        lane.group.count,
        lx + mw + 8,
        lane.box.y + 29,
        `400 11px ${SANS}`,
        MUTE,
      );
  }
  // the batch's title row
  ctx.fillStyle = TYPES.interval.fill;
  ctx.fillRect(
    g.batch.x + 3,
    g.batch.y + 3,
    g.batch.w - 6,
    g.gridY - g.batch.y - 6,
  );
  const bx = g.batch.x + 12;
  const bw = text(ctx, "batch", bx, g.batch.y + 27, `700 15px ${MONO}`, INK);
  text(
    ctx,
    "one batch, many datasets",
    bx + bw + 10,
    g.batch.y + 27,
    `400 12.5px ${SANS}`,
    MUTE,
  );
  text(
    ctx,
    count,
    g.batch.x + g.batch.w - 12,
    g.batch.y + 27,
    `500 12px ${MONO}`,
    INK,
    "right",
  );
  // the readout's lines
  ctx.fillStyle = BOX_FILL;
  ctx.fillRect(g.wall.x + 4, g.readoutY - 28, g.wall.w - 8, 50);
}

export function drawFrame(
  ctx: CanvasRenderingContext2D,
  g: Geo,
  sim: Sim,
  opts: FrameOptions = {},
) {
  const { flights = true, readouts = true } = opts;
  const t = sim.t;

  // Windows on the wall: they open, stay while the crop travels, then fade.
  for (const s of sim.live) {
    const age = t - s.t0;
    if (age < 0) continue;
    const fade = 1 - clamp01((t - lands(s) - (MARK_S - 0.5)) / 0.5);
    if (fade <= 0) continue;
    const band = g.bands[s.band];
    const open = easeIO(clamp01(age / OPEN_S));
    const w = Math.max(1, Math.round(g.winW * open));
    const x = band.x + s.x + Math.round((g.winW - w) / 2);
    const y = band.y - 3;
    const h = band.h + 6;
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.globalCompositeOperation = "multiply";
    ctx.fillStyle = WINDOW_TINT;
    ctx.globalAlpha = fade * 0.5;
    ctx.fillRect(x, y, w, h);
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.setLineDash([3, 2]);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.25;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    ctx.restore();
  }

  // The batch's cells: the previous batch stays, dimmed, until overwritten.
  const sendP = sim.sentAt === null ? 1 : clamp01((t - sim.sentAt) / SEND_S);
  for (let k = 0; k < BATCH; k++) {
    const b = { x: cellX(g, k), y: cellY(g, k), w: g.cellW, h: g.cellH };
    const s = sim.cells[k];
    if (!s) {
      roundRect(ctx, b, 2, CELL_EMPTY, "rgba(17,19,24,0.16)", 1);
      continue;
    }
    const current = s.batch === sim.batch;
    let alpha = current ? 1 : 0.38;
    if (!current && sim.sentAt !== null && s.batch === sim.batch - 1)
      alpha = 1 - 0.62 * easeIO(sendP);
    if (alpha < 1) roundRect(ctx, b, 2, CELL_EMPTY, null);
    drawCrop(ctx, g, s, b, alpha);
  }

  // As a full batch leaves, its box pulses once.
  if (sim.sentAt !== null) {
    const pulse = Math.sin(Math.PI * clamp01(sendP * 1.5));
    ctx.save();
    ctx.globalAlpha = 0.55 * pulse;
    roundRect(
      ctx,
      {
        x: g.batch.x - 4,
        y: g.batch.y - 4,
        w: g.batch.w + 8,
        h: g.batch.h + 8,
      },
      13,
      null,
      INK,
      2,
    );
    ctx.restore();
  }

  // Batch -> model: the arrow, a batch travelling down it, the model box.
  const glow = sim.sentAt === null ? 0 : Math.sin(Math.PI * sendP);
  const cx = Math.round(g.batch.x + g.batch.w / 2) + 0.5;
  const a0 = g.batch.y + g.batch.h + 3;
  const a1 = g.model.y - 3;
  arrow(ctx, cx, a0, cx, a1);
  if (sim.sentAt !== null && sendP < 1) {
    const p = easeIO(clamp01(sendP * 1.15));
    const my = a0 + (a1 - a0 - 10) * p;
    ctx.save();
    ctx.globalAlpha = 1 - clamp01((p - 0.75) / 0.25);
    roundRect(
      ctx,
      { x: cx - 12.5, y: my - 2, w: 25, h: 10 },
      2,
      TYPES.interval.fill,
      INK,
      1,
    );
    ctx.restore();
  }
  roundRect(
    ctx,
    g.model,
    10,
    glow > 0 ? mix(MODEL_FILL, "#dcdde0", glow) : MODEL_FILL,
    MODEL_LINE,
    2,
  );
  const mx = g.model.x + (g.phone ? 12 : 15);
  const my = g.model.y + g.model.h / 2 + 5;
  const mw = text(ctx, "model(**batch)", mx, my, `700 14px ${MONO}`, INK);
  text(ctx, "your model", mx + mw + 12, my, `400 12.5px ${SANS}`, MUTE);

  // How full the batch being filled is.
  const landed =
    sim.sentAt !== null && t - sim.sentAt < SEND_S * 0.6
      ? BATCH
      : sim.cells.filter((c) => c && c.batch === sim.batch).length;
  const count = `${String(landed).padStart(2, "\u2007")} / ${BATCH}`;
  text(
    ctx,
    count,
    g.batch.x + g.batch.w - (g.phone ? 12 : 15),
    g.batch.y + 27,
    `500 12px ${MONO}`,
    INK,
    "right",
  );

  // Crops in flight: the crop itself, easing from its window into its cell.
  if (flights) {
    for (const s of sim.live) {
      const age = t - s.t0 - OPEN_S;
      if (age < 0 || t >= lands(s)) continue;
      const p = easeIO(clamp01(age / FLY_S));
      const band = g.bands[s.band];
      const x0 = band.x + s.x;
      const y0 = band.y;
      const x1 = cellX(g, s.cell);
      const y1 = cellY(g, s.cell);
      const u = p;
      const v = 1 - u;
      let x: number;
      let y: number;
      if (g.phone) {
        // vertical start and end tangents
        const dy = y1 - y0;
        x =
          v * v * v * x0 +
          3 * v * v * u * x0 +
          3 * v * u * u * x1 +
          u * u * u * x1;
        y =
          v * v * v * y0 +
          3 * v * v * u * (y0 + dy * 0.45) +
          3 * v * u * u * (y1 - dy * 0.35) +
          u * u * u * y1;
      } else {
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
      const grow = 1 - Math.pow(1 - clamp01(age / (FLY_S * 0.55)), 3);
      const w = g.winW + (g.cellW - g.winW) * grow;
      const h = band.h + (g.cellH - band.h) * grow;
      drawCrop(
        ctx,
        g,
        s,
        {
          x: Math.round(x),
          y: Math.round(y),
          w: Math.round(w),
          h: Math.round(h),
        },
        1,
      );
    }
  }

  if (g.phone && flights) phoneLabelsOnTop(ctx, g, count);

  // The nested id of the newest window.
  if (readouts) {
    const s = newest(sim);
    const x = g.wall.x + (g.phone ? 12 : 16);
    const font = `${g.phone ? 10.5 : 11.5}px ${MONO}`;
    if (g.phone) {
      text(ctx, "newest window", x, g.readoutY - 15, `400 ${font}`, MUTE);
    }
    const lw = g.phone
      ? 0
      : text(ctx, "newest window  ", x, g.readoutY, `400 ${font}`, MUTE);
    if (s) {
      const band = g.bands[s.band];
      const cls = GROUPS[band.group].cls;
      if (band.group !== 0) {
        // Only Perich's session ids are known here: show the dataset name.
        const fw = text(ctx, "from ", x + lw, g.readoutY, `400 ${font}`, MUTE);
        text(ctx, cls, x + lw + fw, g.readoutY, `500 ${font}`, INK);
      } else {
        const dw = text(
          ctx,
          `"${cls}/`,
          x + lw,
          g.readoutY,
          `500 ${font}`,
          INK,
        );
        // On phones the recording id goes on the next line.
        text(
          ctx,
          `${band.id}"`,
          g.phone ? x : x + lw + dw,
          g.phone ? g.readoutY + 14 : g.readoutY,
          `400 ${font}`,
          MUTE,
        );
      }
    }
  }
}

function mix(a: string, b: string, u: number): string {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * u)).join(",")})`;
}
