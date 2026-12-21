import { useCallback, useEffect, useMemo, useRef } from "react";
import Code from "../components/Code";
import { C, Eyebrow, Lead, Slide, Title } from "../components/Section";
import {
  BOX,
  GRAY_FILL,
  INK,
  MUTE,
  PINK,
  TICK,
  TICK_SOFT,
  TRACE,
  TYPES,
  WINDOW_TINT,
  withAlpha,
} from "../lib/colors";
import {
  setupCanvas,
  useAnimationFrame,
  useElementWidth,
  useInView,
  useMediaQuery,
  usePageVisible,
  usePrefersReducedMotion,
  TALL,
} from "../lib/hooks";
import { PERICH_SESSIONS } from "../lib/content";
import { hash2, mulberry32, uniform, valueNoise } from "../lib/random";

// With NestedDataset, one sampler and one DataLoader draw training windows
// from many recordings of many datasets at once. Drawn like the library's
// diagrams: a NestedDataset box with one pastel lane per dataset, dashed warm
// windows, the batch in a pink box (like `collate`) and the model in gray.

/* -------------------------------------------------------------------------- */
/* The datasets on the wall                                                   */
/* -------------------------------------------------------------------------- */

type Kind = "spikes" | "calcium" | "ieeg";

interface Group {
  id: string; // brainset id
  cls: string; // Dataset class
  modality: string;
  count?: string; // documented number of recordings
  kind: Kind;
  strips: number; // recordings drawn (not a claim about the dataset's size)
  args?: string;
}

const GROUPS: Group[] = [
  {
    id: "perich_miller_population_2018",
    cls: "PerichMillerPopulation2018",
    modality: "spiking",
    count: "111 recordings",
    kind: "spikes",
    strips: 3,
  },
  {
    id: "churchland_shenoy_neural_2012",
    cls: "ChurchlandShenoyNeural2012",
    modality: "spiking",
    count: "10 recordings",
    kind: "spikes",
    strips: 2,
  },
  {
    id: "odoherty_sabes_nonhuman_2017",
    cls: "OdohertySabesNonhuman2017",
    modality: "spiking",
    count: "47 recordings",
    kind: "spikes",
    strips: 2,
  },
  {
    id: "allen_visual_coding_ophys_2016",
    cls: "AllenVisualCodingOphys2016",
    modality: "calcium imaging",
    count: "1,334 sessions",
    kind: "calcium",
    strips: 2,
  },
  {
    id: "kochi_visualnaming_ds006914",
    cls: "KochiVisualNamingDS006914",
    modality: "iEEG",
    kind: "ieeg",
    strips: 2,
    args: ', split_type="intrasession"',
  },
];

const LANE_TYPE: Record<Kind, "irregular" | "regular"> = {
  spikes: "irregular", // IrregularTimeSeries
  calcium: "regular", // RegularTimeSeries
  ieeg: "regular",
};

const BATCH = 32;
const SPAWN_S = 0.34; // a new window about this often
const OPEN_S = 0.3; // a window opens on its recording
const FLY_S = 1.25; // ... then its crop travels to its cell
const MARK_S = 1.1; // the window stays marked on the wall this long
const HOLD_S = 0.5; // a full batch waits this long
const SEND_S = 0.9; // ... then goes to the model

const MONO = "'JetBrains Mono', ui-monospace, monospace";
const SANS = "Inter, ui-sans-serif, system-ui, sans-serif";
const BAND_LINE = "#8a9099"; // a recording's outline on the wall
const CELL_LINE = "#d9a9ab"; // an empty cell in the pink batch box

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
  kind: Kind;
  id: string; // the recording id NestedDataset would give it
  x: number;
  y: number;
  len: number; // px
  seed: number;
}

interface Geometry {
  w: number;
  h: number;
  compact: boolean;
  font: number;
  wallBox: Rect;
  lanes: { rect: Rect; group: Group }[];
  bandH: number;
  rows: number; // unit rows (spikes) or traces per band
  strips: Strip[];
  winW: number;
  batchBox: Rect;
  cellW: number;
  cellH: number;
  gap: number;
  cols: number; // 4 x 8 beside the wall; 8 x 4 under it on phones
  gridX: number;
  gridY: number;
  gridW: number;
  gridH: number;
  modelBox: Rect;
}

function computeGeometry(w: number, h: number): Geometry {
  const compact = w < 520;
  const font = compact ? 10.5 : 11;
  const titleH = compact ? 34 : 40;
  const pad = compact ? 6 : 8; // lane inset from the box
  const lanePad = 6; // strip inset from the lane
  // The id, then modality and count: on one line, or two on phones.
  const labelH = compact ? 2 * font + 12 : font + 11;
  const laneGap = 6;
  const numStrips = GROUPS.reduce((n, g) => n + g.strips, 0);

  // The batch: 32 cells shaped like a window, a bit larger. Beside the
  // wall (4 x 8) on laptops; under it (8 x 4) on phones.
  const cols = compact ? 8 : 4;
  const rowsN = BATCH / cols;
  const gap = compact ? 3 : 4;
  const boxPad = compact ? 6 : 10;
  const gridTarget = compact ? w - 2 * boxPad : w * 0.28;
  const cellW = Math.floor((gridTarget - (cols - 1) * gap) / cols);

  // On phones the wall gets the top of the canvas, the batch the rest.
  const wallH = compact ? h - 214 : h;
  const wallW = compact
    ? w
    : Math.round(w - gridTarget - 2 * boxPad - w * 0.045);
  const wallBox = { x: 0, y: 0, w: wallW, h: wallH };
  const avail =
    wallH -
    titleH -
    pad -
    (GROUPS.length - 1) * laneGap -
    GROUPS.length * (labelH + lanePad);
  const pitch = avail / numStrips;
  const bandH = Math.min(20, Math.max(10, Math.round(pitch * 0.82)));
  // Unit rows in a spiking band: two, so each tick is tall enough to read as
  // a tick.
  const rows = 2;
  const winW = Math.round(bandH * 2.2);
  const cellH = Math.round((cellW * bandH) / winW);
  const gridW = cols * cellW + (cols - 1) * gap;
  const gridH = rowsN * cellH + (rowsN - 1) * gap;

  const rng = mulberry32(7);
  const strips: Strip[] = [];
  const lanes: Geometry["lanes"] = [];
  let y = titleH;
  const laneX = pad;
  const laneW = wallW - 2 * pad;
  const stripX = laneX + lanePad;
  const stripMax = laneW - 2 * lanePad;
  GROUPS.forEach((g, gi) => {
    const top = y;
    y += labelH;
    // The longest recording of each dataset spans the lane; the rest vary.
    const longest = Math.floor(rng() * g.strips);
    for (let i = 0; i < g.strips; i++) {
      const frac = i === longest ? 1 : uniform(rng, 0.45, 0.97);
      strips.push({
        kind: g.kind,
        x: stripX,
        y: Math.round(y + (pitch - bandH) / 2),
        len: Math.round(stripMax * frac),
        seed: gi * 100 + i,
        // Dataset names are the class names (a list was passed to
        // NestedDataset). Only Perich's session ids are known here.
        id:
          g.cls +
          "/" +
          (g.kind === "spikes" && gi === 0
            ? PERICH_SESSIONS[(i * 13 + 5) % PERICH_SESSIONS.length]
            : "…"),
      });
      y += pitch;
    }
    y += lanePad;
    lanes.push({ rect: { x: laneX, y: top, w: laneW, h: y - top }, group: g });
    y += laneGap;
  });

  // Batch box on the right, the model under it.
  const batchTitle = compact ? 30 : 36;
  const batchBox = {
    x: w - gridW - 2 * boxPad,
    y: 0,
    w: gridW + 2 * boxPad,
    h: batchTitle + gridH + boxPad,
  };
  const modelH = compact ? 34 : 40;
  const arrowL = compact ? 34 : 44;
  const blockH = batchBox.h + arrowL + modelH;
  batchBox.y = compact ? wallH + 16 : Math.max(0, Math.round((h - blockH) / 2));
  const gridX = batchBox.x + boxPad;
  const gridY = batchBox.y + batchTitle;
  const modelBox = compact
    ? { x: w / 2 - 80, y: batchBox.y + batchBox.h + arrowL, w: 160, h: modelH }
    : {
        x: batchBox.x + 12,
        y: batchBox.y + batchBox.h + arrowL,
        w: batchBox.w - 24,
        h: modelH,
      };
  return {
    w,
    h,
    compact,
    font,
    wallBox,
    lanes,
    bandH,
    rows,
    strips,
    winW,
    batchBox,
    cellW,
    cellH,
    gap,
    cols,
    gridX,
    gridY,
    gridW,
    gridH,
    modelBox,
  };
}

const cellX = (g: Geometry, k: number) =>
  g.gridX + (k % g.cols) * (g.cellW + g.gap);
const cellY = (g: Geometry, k: number) =>
  g.gridY + Math.floor(k / g.cols) * (g.cellH + g.gap);

/* -------------------------------------------------------------------------- */
/* Drawing the data                                                           */
/* -------------------------------------------------------------------------- */

/** One trace of a regular signal, in [0, 1], at data position t (px). */
function traceValue(kind: Kind, seed: number, t: number): number {
  if (kind === "calcium") {
    // sparse transients: fast rise, slow decay
    let v = 0.06;
    for (let k = Math.floor(t / 24) - 4; k <= Math.floor(t / 24); k++) {
      if (hash2(seed * 17 + 3, k) > 0.42) continue;
      const te = (k + hash2(seed * 17 + 4, k)) * 24;
      const dt = t - te;
      if (dt < 0) continue;
      v +=
        (0.45 + 0.55 * hash2(seed, k)) *
        Math.exp(-dt / 20) *
        Math.min(1, dt / 2.5);
    }
    return Math.min(1, v);
  }
  return Math.min(
    1,
    Math.max(
      0,
      0.5 +
        0.26 * valueNoise(t * 0.08, seed * 5 + 1) +
        0.22 * valueNoise(t * 0.6, seed * 5 + 2),
    ),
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
  tick: string,
  trace: string,
  offset = 0,
  scale = 1,
) {
  if (w < 1 || h < 2) return;
  const inset =
    kind === "spikes" ? Math.max(1.5, h * 0.08) : Math.max(1.5, h * 0.12);
  const iy = y + inset;
  const ih = h - 2 * inset;
  if (kind === "spikes") {
    const rowH = ih / rows;
    ctx.fillStyle = tick;
    const tickH = Math.max(1.5, rowH * 0.84);
    const i0 = Math.floor(offset);
    const i1 = Math.ceil(offset + w / scale);
    for (let r = 0; r < rows; r++) {
      const rate = 0.02 + 0.04 * hash2(seed, r + 50);
      for (let i = i0; i < i1; i++) {
        const burst = 0.5 + 0.5 * valueNoise(i * 0.045, seed * 7 + r);
        if (
          i % 2 === 0 &&
          hash2(seed * 131 + r, i) < rate + 0.3 * burst * burst * burst
        ) {
          const px = Math.round(x + (i - offset) * scale);
          if (px < x + 1 || px >= x + w - 2) continue;
          ctx.fillRect(px, iy + r * rowH + (rowH - tickH) / 2, 2, tickH);
        }
      }
    }
    return;
  }
  ctx.strokeStyle = trace;
  ctx.lineWidth = 1;
  ctx.lineJoin = "round";
  const lanes = 2; // two traces, each in its own lane
  const laneH = ih / lanes;
  for (let r = 0; r < lanes; r++) {
    ctx.beginPath();
    for (let i = 1; i <= w - 1; i++) {
      const v = traceValue(kind, seed * 3 + r, offset + i / scale);
      const py = iy + r * laneH + laneH - 0.5 - v * (laneH - 1);
      if (i === 1) ctx.moveTo(x + i, py);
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
  width = 1,
) {
  ctx.beginPath();
  ctx.roundRect(r.x, r.y, r.w, r.h, radius);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}

/** The boxes, lanes, labels and recordings: everything that does not move. */
function drawStatic(ctx: CanvasRenderingContext2D, g: Geometry) {
  ctx.clearRect(0, 0, g.w, g.h);
  const B = g.wallBox;
  roundRect(
    ctx,
    { x: B.x + 1, y: B.y + 1, w: B.w - 2, h: B.h - 2 },
    12,
    BOX,
    INK,
    2,
  );
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.font = `700 ${g.compact ? 15 : 18}px ${MONO}`;
  ctx.fillStyle = INK;
  ctx.fillText("NestedDataset", 12, g.compact ? 23 : 27);
  if (!g.compact) {
    const tw = ctx.measureText("NestedDataset").width;
    ctx.font = `400 12.5px ${SANS}`;
    ctx.fillStyle = MUTE;
    ctx.fillText("each band is one recording", 12 + tw + 10, 27);
  }

  for (const { rect, group } of g.lanes) {
    const type = TYPES[LANE_TYPE[group.kind]];
    roundRect(
      ctx,
      { x: rect.x + 0.75, y: rect.y + 0.75, w: rect.w - 1.5, h: rect.h - 1.5 },
      6,
      type.fill,
      INK,
      1.5,
    );
    const lx = rect.x + (g.compact ? 6 : 8);
    const ly = rect.y + g.font + 5;
    ctx.font = `700 ${g.font}px ${MONO}`;
    ctx.fillStyle = INK;
    ctx.fillText(group.id, lx, ly);
    const detail = group.count
      ? `${group.modality} · ${group.count}`
      : group.modality;
    ctx.fillStyle = type.ink;
    if (g.compact) {
      ctx.font = `400 ${g.font}px ${MONO}`;
      ctx.fillText(detail, lx, ly + g.font + 3);
    } else {
      const idW = ctx.measureText(group.id).width;
      ctx.font = `400 ${g.font}px ${MONO}`;
      ctx.fillText(detail, lx + idW + 10, ly);
    }
  }

  for (const s of g.strips) {
    // A recording: a white body on its dataset's lane, with a firm end.
    roundRect(
      ctx,
      { x: s.x, y: s.y, w: s.len, h: g.bandH },
      2,
      "#ffffff",
      null,
    );
    ctx.fillStyle = BAND_LINE;
    ctx.fillRect(s.x + s.len - 1, s.y, 1, g.bandH);
    drawSignal(
      ctx,
      s.kind,
      s.seed,
      g.rows,
      s.x,
      s.y,
      s.len,
      g.bandH,
      TICK_SOFT,
      TRACE,
    );
  }

  // the batch box and the model
  const P = g.batchBox;
  roundRect(
    ctx,
    { x: P.x + 1, y: P.y + 1, w: P.w - 2, h: P.h - 2 },
    10,
    PINK,
    INK,
    2,
  );
  ctx.font = `700 ${g.compact ? 13 : 15}px ${MONO}`;
  ctx.fillStyle = INK;
  ctx.fillText("batch", g.gridX, g.gridY - (g.compact ? 11 : 13));
  for (let k = 0; k < BATCH; k++) {
    roundRect(
      ctx,
      {
        x: cellX(g, k) + 0.5,
        y: cellY(g, k) + 0.5,
        w: g.cellW - 1,
        h: g.cellH - 1,
      },
      1.5,
      "#ffffff",
      CELL_LINE,
      1,
    );
  }
  const M = g.modelBox;
  roundRect(
    ctx,
    { x: M.x + 0.75, y: M.y + 0.75, w: M.w - 1.5, h: M.h - 1.5 },
    8,
    GRAY_FILL,
    INK,
    1.5,
  );
}

/* -------------------------------------------------------------------------- */
/* The animation                                                              */
/* -------------------------------------------------------------------------- */

interface Sample {
  strip: number;
  x: number; // window position on its strip (px from the strip's start)
  cell: number;
  t0: number; // when it was picked
  batch: number;
}

interface Sim {
  t: number;
  nextSpawn: number;
  batch: number; // the batch being filled
  filled: number; // its cells claimed so far
  live: Sample[]; // samples still on screen (window marks, flights, cells)
  cells: (Sample | null)[]; // what each cell shows
  sentAt: number | null; // when the last full batch went to the model
  sent: Sample[];
  rng: () => number;
}

function newSim(): Sim {
  return {
    t: 0,
    nextSpawn: 0.3,
    batch: 0,
    filled: 0,
    live: [],
    cells: new Array(BATCH).fill(null),
    sentAt: null,
    sent: [],
    rng: mulberry32(2024),
  };
}

const ease = (p: number) =>
  p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const lands = (s: Sample) => s.t0 + OPEN_S + FLY_S;

function pickWindow(sim: Sim, g: Geometry): { strip: number; x: number } {
  // Like a random sampler over all recordings: proportional to length.
  const room = g.strips.map((s) => Math.max(0, s.len - g.winW - 4));
  let r = sim.rng() * room.reduce((a, b) => a + b, 0);
  for (let i = 0; i < room.length; i++) {
    if (r < room[i]) return { strip: i, x: Math.round(r) + 2 };
    r -= room[i];
  }
  return { strip: 0, x: 2 };
}

function step(sim: Sim, g: Geometry, dt: number) {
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
    sim.nextSpawn += SPAWN_S * (0.7 + 0.6 * sim.rng());
  }

  // Samples that have landed take over their cell.
  for (const s of sim.live) {
    if (t >= lands(s) && sim.cells[s.cell] !== s) {
      const prev = sim.cells[s.cell];
      if (!prev || prev.batch < s.batch) sim.cells[s.cell] = s;
    }
  }

  // A full batch, once landed, goes to the model; the next one starts.
  if (sim.filled >= BATCH) {
    const mine = sim.live.filter((s) => s.batch === sim.batch);
    const last = Math.max(...mine.map(lands));
    if (t >= last + HOLD_S) {
      sim.sentAt = t;
      sim.sent = mine;
      sim.batch++;
      sim.filled = 0;
      sim.nextSpawn = t + 0.15;
    }
  }
  if (sim.sentAt !== null && t > sim.sentAt + SEND_S) sim.sentAt = null;

  const keep = new Set(sim.cells);
  sim.live = sim.live.filter((s) => keep.has(s) || t < lands(s) + MARK_S);
}

/** A crop: the window's data, magnified into a box. */
function drawCrop(
  ctx: CanvasRenderingContext2D,
  g: Geometry,
  s: Sample,
  x: number,
  y: number,
  w: number,
  h: number,
  alpha: number,
  outline: string | null,
) {
  const strip = g.strips[s.strip];
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.clip();
  ctx.globalAlpha = alpha;
  drawSignal(
    ctx,
    strip.kind,
    strip.seed,
    g.rows,
    x,
    y,
    w,
    h,
    TICK,
    TRACE,
    s.x,
    w / g.winW,
  );
  ctx.restore();
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1;
    ctx.strokeRect(
      Math.round(x) + 0.5,
      Math.round(y) + 0.5,
      Math.round(w) - 1,
      Math.round(h) - 1,
    );
  }
}

function drawFrame(
  ctx: CanvasRenderingContext2D,
  g: Geometry,
  sim: Sim,
  base: HTMLCanvasElement,
) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.drawImage(base, 0, 0);
  ctx.restore();
  const t = sim.t;

  // Windows on the wall: they open, stay while the crop travels, then fade.
  for (const s of sim.live) {
    const age = t - s.t0;
    if (age < 0) continue;
    const fade = 1 - clamp01((t - lands(s) - (MARK_S - 0.6)) / 0.6);
    if (fade <= 0) continue;
    const strip = g.strips[s.strip];
    const open = ease(clamp01(age / OPEN_S));
    const w = Math.max(1, Math.round(g.winW * open));
    const x = strip.x + s.x + Math.round((g.winW - w) / 2);
    const y = strip.y;
    ctx.save();
    ctx.globalAlpha = fade;
    // the data inside the window, in ink
    ctx.beginPath();
    ctx.rect(x, y, w, g.bandH);
    ctx.clip();
    drawSignal(
      ctx,
      strip.kind,
      strip.seed,
      g.rows,
      strip.x,
      y,
      strip.len,
      g.bandH,
      TICK,
      TRACE,
    );
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.globalCompositeOperation = "multiply";
    ctx.fillStyle = withAlpha(WINDOW_TINT, 0.55);
    ctx.fillRect(x - 1, y - 3, w + 2, g.bandH + 6);
    ctx.globalCompositeOperation = "source-over";
    ctx.setLineDash([3, 2]);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(Math.round(x) - 1.5, y - 3.5, w + 3, g.bandH + 7);
    ctx.restore();
  }

  // The batch: previous samples stay dimmed until new ones replace them.
  const sendP = sim.sentAt === null ? 1 : clamp01((t - sim.sentAt) / SEND_S);
  for (let k = 0; k < BATCH; k++) {
    const s = sim.cells[k];
    if (!s) continue;
    const current = s.batch === sim.batch;
    let alpha = current ? 1 : 0.28;
    if (!current && sim.sentAt !== null && s.batch === sim.batch - 1)
      alpha = 1 - 0.72 * ease(sendP); // just sent: dims as it goes
    drawCrop(
      ctx,
      g,
      s,
      cellX(g, k),
      cellY(g, k),
      g.cellW,
      g.cellH,
      alpha,
      current ? withAlpha(INK, 0.55) : CELL_LINE,
    );
  }

  // As a batch leaves, the box pulses once.
  const P = g.batchBox;
  if (sim.sentAt !== null) {
    const pulse = Math.sin(Math.PI * clamp01(sendP * 1.6));
    ctx.strokeStyle = withAlpha(INK, 0.8 * pulse);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(P.x - 4.5, P.y - 4.5, P.w + 9, P.h + 9, 13);
    ctx.stroke();
  }

  // Batch -> model.
  const M = g.modelBox;
  const cx = Math.round(P.x + P.w / 2) + 0.5;
  const a0 = P.y + P.h + 4;
  const a1 = M.y - 3;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx, a0);
  ctx.lineTo(cx, a1 - 8);
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.moveTo(cx, a1);
  ctx.lineTo(cx - 4.5, a1 - 9);
  ctx.lineTo(cx + 4.5, a1 - 9);
  ctx.closePath();
  ctx.fill();
  // a batch travelling down the arrow
  if (sim.sentAt !== null) {
    const p = ease(sendP);
    const y = a0 + (a1 - a0 - 16) * p;
    ctx.globalAlpha = 1 - p * p;
    ctx.fillStyle = PINK;
    ctx.fillRect(cx - 9, y, 18, 8);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(cx - 9, y, 18, 8);
    ctx.globalAlpha = 1;
  }
  const glow = sim.sentAt === null ? 0 : Math.sin(Math.PI * sendP);
  if (glow > 0) {
    ctx.strokeStyle = withAlpha(INK, glow);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(M.x + 0.75, M.y + 0.75, M.w - 1.5, M.h - 1.5, 8);
    ctx.stroke();
  }
  ctx.font = `700 ${g.compact ? 11.5 : 13}px ${MONO}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = INK;
  ctx.fillText("model(**batch)", M.x + M.w / 2, M.y + M.h / 2 + 0.5);
  ctx.textBaseline = "alphabetic";

  // how full the batch being filled is
  const landed = sim.cells.filter((c) => c && c.batch === sim.batch).length;
  ctx.textAlign = "right";
  ctx.font = `400 ${g.compact ? 11 : 12}px ${MONO}`;
  ctx.fillStyle = INK;
  ctx.fillText(
    `${landed} / ${BATCH}`,
    g.gridX + g.gridW,
    g.gridY - (g.compact ? 11 : 13),
  );
  ctx.textAlign = "left";

  // Crops in flight: the crop itself, easing from its window into its cell.
  for (const s of sim.live) {
    const age = t - s.t0 - OPEN_S;
    if (age < 0 || t >= lands(s)) continue;
    const p = ease(clamp01(age / FLY_S));
    const strip = g.strips[s.strip];
    const x0 = strip.x + s.x;
    const y0 = strip.y;
    const x1 = cellX(g, s.cell);
    const y1 = cellY(g, s.cell);
    // horizontal start and end tangents
    const u = p;
    const v = 1 - u;
    const dx = x1 - x0;
    const x =
      v * v * v * x0 +
      3 * v * v * u * (x0 + dx * 0.45) +
      3 * v * u * u * (x1 - dx * 0.35) +
      u * u * u * x1;
    const y =
      v * v * v * y0 + 3 * v * v * u * y0 + 3 * v * u * u * y1 + u * u * u * y1;
    // grow early, so the crop is recognizable for most of its trip
    const grow = 1 - Math.pow(1 - clamp01(age / (FLY_S * 0.55)), 3);
    const w = g.winW + (g.cellW - g.winW) * grow;
    const h = g.bandH + (g.cellH - g.bandH) * grow;
    drawCrop(ctx, g, s, x, y, w, h, 1, INK);
  }
}

/* -------------------------------------------------------------------------- */
/* The diagram                                                                */
/* -------------------------------------------------------------------------- */

function DatasetWall() {
  const [wrapRef, width] = useElementWidth<HTMLDivElement>();
  const [viewRef, inView] = useInView<HTMLDivElement>({ threshold: 0.2 });
  const pageVisible = usePageVisible();
  const reduced = usePrefersReducedMotion();
  const tall = useMediaQuery(TALL);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const baseRef = useRef<HTMLCanvasElement | null>(null);
  const simRef = useRef<Sim>(newSim());
  const height = width < 520 ? 680 : tall ? 440 : 400;
  const geo = useMemo(
    () => (width === 0 ? null : computeGeometry(width, height)),
    [width, height],
  );

  // Build the static layer and draw a first frame.
  useEffect(() => {
    if (!geo || !canvasRef.current) return;
    let cancelled = false;
    const build = () => {
      if (cancelled || !canvasRef.current) return;
      const base = document.createElement("canvas");
      const bctx = setupCanvas(base, geo.w, geo.h);
      if (bctx) drawStatic(bctx, geo);
      baseRef.current = base;
      ctxRef.current = setupCanvas(canvasRef.current, geo.w, geo.h);
      // Start mid-stream: one batch already sent, the next one under way,
      // so the first frame already shows the idea.
      const sim = newSim();
      if (reduced) {
        for (let k = 0; k < BATCH; k++) {
          const { strip, x } = pickWindow(sim, geo);
          const s = { strip, x, cell: k, t0: 0, batch: 0 };
          sim.live.push(s);
          sim.cells[k] = s;
        }
        sim.t = OPEN_S + FLY_S + 0.1;
      } else {
        for (let i = 0; i < 190; i++) step(sim, geo, 0.1);
      }
      simRef.current = sim;
      if (ctxRef.current) drawFrame(ctxRef.current, geo, sim, base);
      showNewest(geo, sim);
    };
    document.fonts.ready.then(build);
    return () => {
      cancelled = true;
    };
  }, [geo, reduced]);

  // The id of the newest window, as text (updated only when it changes).
  const newestRef = useRef<HTMLSpanElement | null>(null);
  const newestShown = useRef<Sample | null>(null);
  const showNewest = (g: Geometry, sim: Sim) => {
    const s = sim.live.reduce<Sample | null>(
      (a, b) => (b.t0 <= sim.t && (!a || b.t0 > a.t0) ? b : a),
      null,
    );
    if (!s || s === newestShown.current || !newestRef.current) return;
    newestShown.current = s;
    newestRef.current.textContent = `"${g.strips[s.strip].id}"`;
  };

  const onFrame = useCallback(
    (dt: number) => {
      const base = baseRef.current;
      if (!geo || !base || !ctxRef.current) return;
      step(simRef.current, geo, dt);
      drawFrame(ctxRef.current, geo, simRef.current, base);
      showNewest(geo, simRef.current);
    },
    [geo],
  );
  useAnimationFrame(onFrame, !!geo && inView && pageVisible && !reduced);

  return (
    <div ref={viewRef}>
      <div ref={wrapRef} className="relative" style={{ height }}>
        <canvas ref={canvasRef} aria-hidden className="absolute inset-0" />
        <p className="sr-only">
          An animation: windows of equal length are picked at random from
          recordings of five datasets (spiking, calcium imaging and iEEG), and
          each one is copied into a batch of 32 that then goes to the model.
        </p>
      </div>
      <p className="mt-2.5 font-mono text-[11px] break-words text-mute sm:text-[12px]">
        newest window:{" "}
        <span ref={newestRef} className="text-ink">
          …
        </span>
      </p>
      <p className="mt-1 text-[13px] text-mute">
        Every window has the same duration. Synthetic signals; the Perich
        session ids are real.
      </p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Section                                                                    */
/* -------------------------------------------------------------------------- */

const CODE = `dataset = NestedDataset([
${GROUPS.map((g) => `    ${g.cls}(root${g.args ?? ""}),`).join("\n")}
], transform=transform)
sampler = RandomFixedWindowSampler(
    sampling_intervals=dataset.get_sampling_intervals("train"),
    window_length=1.0,
)
loader = DataLoader(
    dataset, sampler=sampler, batch_size=32, collate_fn=collate
)

for batch in loader:  # from here on, plain PyTorch
    output = model(**batch)`;

function PipelineDemo() {
  return (
    <Slide id="multi-dataset" align="top">
      <div className="grid grid-cols-1 gap-x-12 gap-y-4 md:grid-cols-12 md:items-end">
        <div className="md:col-span-6">
          <Eyebrow>Multi-dataset training</Eyebrow>
          <Title>Train on many datasets with one DataLoader.</Title>
        </div>
        <div className="md:col-span-6">
          <Lead>
            <C>NestedDataset</C> puts several datasets behind one. The same
            sampler then draws windows from every recording, so one batch can
            mix sessions, subjects, labs and recording types.
          </Lead>
        </div>
      </div>
      <div className="mt-6 grid grid-cols-1 items-start gap-x-10 gap-y-8 tall:mt-10 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <DatasetWall />
        <Code code={CODE} small marks={["NestedDataset"]} />
      </div>
    </Slide>
  );
}

export default PipelineDemo;
