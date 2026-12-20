import { useCallback, useEffect, useMemo, useRef } from "react";
import Code from "../components/Code";
import { C, Eyebrow, Lead, Slide, Title } from "../components/Section";
import { COLORS, withAlpha } from "../lib/colors";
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

/* -------------------------------------------------------------------------- */
/* The datasets on the wall                                                   */
/* -------------------------------------------------------------------------- */

type Kind = "spikes" | "calcium" | "ieeg";

interface Group {
  id: string; // brainset id
  cls: string; // Dataset class
  modality: string;
  kind: Kind;
  strips: number; // recordings drawn (not a claim about the dataset's size)
  args?: string;
}

const GROUPS: Group[] = [
  {
    id: "perich_miller_population_2018",
    cls: "PerichMillerPopulation2018",
    modality: "spiking",
    kind: "spikes",
    strips: 8,
  },
  {
    id: "churchland_shenoy_neural_2012",
    cls: "ChurchlandShenoyNeural2012",
    modality: "spiking",
    kind: "spikes",
    strips: 5,
  },
  {
    id: "odoherty_sabes_nonhuman_2017",
    cls: "OdohertySabesNonhuman2017",
    modality: "spiking",
    kind: "spikes",
    strips: 5,
  },
  {
    id: "allen_visual_coding_ophys_2016",
    cls: "AllenVisualCodingOphys2016",
    modality: "calcium imaging",
    kind: "calcium",
    strips: 4,
  },
  {
    id: "kochi_visualnaming_ds006914",
    cls: "KochiVisualNamingDS006914",
    modality: "iEEG",
    kind: "ieeg",
    strips: 4,
    args: ', split_type="intrasession"',
  },
];

const KIND_COLOR: Record<Kind, string> = {
  spikes: COLORS.irregular, // IrregularTimeSeries
  calcium: COLORS.regular, // RegularTimeSeries
  ieeg: COLORS.regular, // RegularTimeSeries
};

const BATCH = 32;
const COLS = 4;
const ROWS = BATCH / COLS;
const SPAWN_S = 0.34; // a new window about this often
const OPEN_S = 0.3; // a window opens on its recording
const FLY_S = 1.25; // ... then its crop travels to its cell
const MARK_S = 1.1; // the window stays marked on the wall this long
const HOLD_S = 0.5; // a full batch waits this long
const SEND_S = 0.9; // ... then goes to the model

/* -------------------------------------------------------------------------- */
/* Geometry                                                                   */
/* -------------------------------------------------------------------------- */

interface Strip {
  kind: Kind;
  id: string; // the recording id NestedDataset would give it
  y: number;
  len: number; // px
  seed: number;
}

interface Geometry {
  w: number;
  h: number;
  compact: boolean;
  font: number;
  wallW: number;
  bandH: number;
  rows: number; // unit rows (spikes) or traces per band
  strips: Strip[];
  labels: { y: number; group: Group }[];
  winW: number;
  cellW: number;
  cellH: number;
  gap: number;
  gridX: number;
  gridY: number;
  gridW: number;
  gridH: number;
  modelY: number; // baseline of the model(**batch) label
}

function computeGeometry(w: number, h: number): Geometry {
  const compact = w < 520;
  const font = compact ? 10 : 11;
  const labelH = compact ? 30 : 19; // phone labels wrap under the id
  const groupGap = compact ? 9 : 11;
  const numStrips = GROUPS.reduce((n, g) => n + g.strips, 0);
  const avail = h - GROUPS.length * labelH - (GROUPS.length - 1) * groupGap;
  const pitch = avail / numStrips;
  const bandH = Math.min(14, Math.max(8, Math.round(pitch * 0.78)));
  const rows = bandH >= 13 ? 4 : 3;
  const winW = Math.round(bandH * (compact ? 2 : 2.3));

  // The batch: a 4 x 8 grid of cells shaped like a window, a bit larger.
  const gap = compact ? 3 : 4;
  const gridTarget = w * (compact ? 0.38 : 0.43);
  const cellW = Math.floor((gridTarget - (COLS - 1) * gap) / COLS);
  const cellH = Math.round((cellW * bandH) / winW);
  const gridW = COLS * cellW + (COLS - 1) * gap;
  const gridH = ROWS * cellH + (ROWS - 1) * gap;
  const gridX = w - gridW;
  const wallW = Math.round(w - gridW - w * (compact ? 0.05 : 0.06));

  const rng = mulberry32(7);
  const strips: Strip[] = [];
  const labels: Geometry["labels"] = [];
  let y = 0;
  GROUPS.forEach((g, gi) => {
    labels.push({ y, group: g });
    y += labelH;
    // The longest recording of each dataset spans the wall; the rest vary.
    const longest = Math.floor(rng() * g.strips);
    for (let i = 0; i < g.strips; i++) {
      const frac = i === longest ? 1 : uniform(rng, 0.45, 0.97);
      strips.push({
        kind: g.kind,
        y: Math.round(y + (pitch - bandH) / 2),
        len: Math.round(wallW * frac),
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
    y += groupGap;
  });

  const blockH = gridH + 46; // grid, arrow, label
  const gridY = Math.round((h - blockH) / 2) + 4;
  return {
    w,
    h,
    compact,
    font,
    wallW,
    bandH,
    rows,
    strips,
    labels,
    winW,
    cellW,
    cellH,
    gap,
    gridX,
    gridY,
    gridW,
    gridH,
    modelY: gridY + gridH + 44,
  };
}

const cellX = (g: Geometry, k: number) =>
  g.gridX + (k % COLS) * (g.cellW + g.gap);
const cellY = (g: Geometry, k: number) =>
  g.gridY + Math.floor(k / COLS) * (g.cellH + g.gap);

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
  color: string,
  offset = 0,
  scale = 1,
) {
  if (w < 1 || h < 2) return;
  const rowH = h / rows;
  if (kind === "spikes") {
    ctx.fillStyle = color;
    const tickH = Math.max(2, Math.round(rowH) - 1);
    const i0 = Math.floor(offset);
    const i1 = Math.ceil(offset + w / scale);
    for (let r = 0; r < rows; r++) {
      const rate = 0.1 + 0.18 * hash2(seed, r + 50);
      for (let i = i0; i < i1; i++) {
        const burst = 0.5 + 0.5 * valueNoise(i * 0.045, seed * 7 + r);
        if (hash2(seed * 131 + r, i) < rate + 0.32 * burst * burst * burst) {
          const px = Math.round(x + (i - offset) * scale);
          if (px >= x + w) continue;
          ctx.fillRect(px, Math.round(y + r * rowH), 1, tickH);
        }
      }
    }
    return;
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  for (let r = 0; r < rows - 1; r++) {
    // rows - 1 traces, each in its own lane
    const lanes = rows - 1;
    const laneH = h / lanes;
    ctx.beginPath();
    for (let i = 0; i <= w; i++) {
      const v = traceValue(kind, seed * 3 + r, offset + i / scale);
      const py = y + r * laneH + laneH - 0.5 - v * (laneH - 1);
      if (i === 0) ctx.moveTo(x + i, py);
      else ctx.lineTo(x + i, py);
    }
    ctx.stroke();
  }
}

/** The wall of recordings, without anything that moves. */
function drawWall(
  ctx: CanvasRenderingContext2D,
  g: Geometry,
  strength: number,
  chrome: boolean,
) {
  ctx.clearRect(0, 0, g.w, g.h);
  for (const s of g.strips) {
    if (chrome) {
      ctx.fillStyle = "rgba(255,255,255,0.04)";
      ctx.fillRect(0, s.y - 1, s.len, g.bandH + 2);
      // where the recording ends
      ctx.fillStyle = "rgba(255,255,255,0.32)";
      ctx.fillRect(s.len - 1, s.y - 1, 1, g.bandH + 2);
    }
    drawSignal(
      ctx,
      s.kind,
      s.seed,
      g.rows,
      0,
      s.y,
      s.len - (chrome ? 2 : 0),
      g.bandH,
      withAlpha(KIND_COLOR[s.kind], strength),
    );
  }
  if (!chrome) return;

  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.font = `${g.font}px 'JetBrains Mono', monospace`;
  for (const { y, group } of g.labels) {
    ctx.fillStyle = "#d1d5db";
    ctx.fillText(group.id, 0, y + g.font + 1);
    ctx.fillStyle = KIND_COLOR[group.kind];
    if (g.compact) {
      ctx.fillText(group.modality, 0, y + 2 * g.font + 5);
    } else {
      const idW = ctx.measureText(group.id + "  ").width;
      ctx.fillText(group.modality, idW, y + g.font + 1);
    }
  }
}

/* -------------------------------------------------------------------------- */
/* The animation                                                              */
/* -------------------------------------------------------------------------- */

interface Sample {
  strip: number;
  x: number; // window position on its strip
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
  const room = g.strips.map((s) => Math.max(0, s.len - g.winW - 2));
  let r = sim.rng() * room.reduce((a, b) => a + b, 0);
  for (let i = 0; i < room.length; i++) {
    if (r < room[i]) return { strip: i, x: Math.round(r) };
    r -= room[i];
  }
  return { strip: 0, x: 0 };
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

function drawCrop(
  ctx: CanvasRenderingContext2D,
  g: Geometry,
  s: Sample,
  x: number,
  y: number,
  w: number,
  h: number,
  alpha: number,
) {
  const strip = g.strips[s.strip];
  ctx.fillStyle = `rgba(20,20,22,${alpha})`;
  ctx.fillRect(x, y, w, h);
  drawSignal(
    ctx,
    strip.kind,
    strip.seed,
    g.rows,
    x,
    y,
    w,
    h,
    withAlpha(KIND_COLOR[strip.kind], alpha),
    s.x,
    w / g.winW,
  );
}

function drawFrame(
  ctx: CanvasRenderingContext2D,
  g: Geometry,
  sim: Sim,
  dim: HTMLCanvasElement,
  bright: HTMLCanvasElement,
  dpr: number,
) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.drawImage(dim, 0, 0);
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
    const x = s.x + Math.round((g.winW - w) / 2);
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.drawImage(
      bright,
      x * dpr,
      strip.y * dpr,
      w * dpr,
      g.bandH * dpr,
      x,
      strip.y,
      w,
      g.bandH,
    );
    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.lineWidth = 1;
    ctx.strokeRect(x - 0.5, strip.y - 2.5, w + 1, g.bandH + 5);
    ctx.restore();
  }

  // The batch: previous samples stay dimmed until new ones replace them.
  const sendP = sim.sentAt === null ? 1 : clamp01((t - sim.sentAt) / SEND_S);
  for (let k = 0; k < BATCH; k++) {
    const x = cellX(g, k);
    const y = cellY(g, k);
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.strokeRect(x + 0.5, y + 0.5, g.cellW - 1, g.cellH - 1);
    const s = sim.cells[k];
    if (!s) continue;
    const current = s.batch === sim.batch;
    let alpha = current ? 1 : 0.3;
    if (!current && sim.sentAt !== null && s.batch === sim.batch - 1)
      alpha = 1 - 0.7 * ease(sendP); // just sent: dims as it goes
    drawCrop(ctx, g, s, x, y, g.cellW, g.cellH, alpha);
  }

  // As a batch leaves, the whole grid pulses once, then settles dim.
  if (sim.sentAt !== null) {
    const pulse = Math.sin(Math.PI * clamp01(sendP * 1.6));
    ctx.strokeStyle = `rgba(255,255,255,${0.7 * pulse})`;
    ctx.strokeRect(g.gridX - 4.5, g.gridY - 4.5, g.gridW + 9, g.gridH + 9);
  }

  // Batch -> model.
  const glow = sim.sentAt === null ? 0 : Math.sin(Math.PI * sendP);
  const cx = Math.round(g.gridX + g.gridW / 2) + 0.5;
  const a0 = g.gridY + g.gridH + 8;
  const a1 = g.modelY - 16;
  ctx.strokeStyle = `rgba(255,255,255,${0.3 + 0.6 * glow})`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx, a0);
  ctx.lineTo(cx, a1);
  ctx.moveTo(cx - 3.5, a1 - 4);
  ctx.lineTo(cx, a1);
  ctx.lineTo(cx + 3.5, a1 - 4);
  ctx.stroke();
  // a batch travelling down the arrow
  if (sim.sentAt !== null) {
    const p = ease(sendP);
    const y = a0 + (a1 - a0 - 6) * p;
    ctx.fillStyle = `rgba(255,255,255,${0.85 * (1 - p)})`;
    ctx.fillRect(cx - 7.5, y, 15, 5);
  }
  ctx.font = `${g.font + 1}px 'JetBrains Mono', monospace`;
  ctx.textAlign = "center";
  ctx.fillStyle = `rgba(243,244,246,${0.75 + 0.25 * glow})`;
  ctx.fillText("model(**batch)", cx, g.modelY);
  ctx.textAlign = "left";
  ctx.font = `${g.font}px 'JetBrains Mono', monospace`;
  ctx.fillStyle = "#9ca3af";
  ctx.fillText("batch", g.gridX, g.gridY - 9);
  // how full the batch being filled is
  const landed = sim.cells.filter((c) => c && c.batch === sim.batch).length;
  ctx.textAlign = "right";
  ctx.fillStyle = "#d1d5db";
  ctx.fillText(`${landed} / ${BATCH}`, g.gridX + g.gridW, g.gridY - 9);
  ctx.textAlign = "left";

  // Crops in flight: the crop itself, easing from its window into its cell.
  for (const s of sim.live) {
    const age = t - s.t0 - OPEN_S;
    if (age < 0 || t >= lands(s)) continue;
    const p = ease(clamp01(age / FLY_S));
    const strip = g.strips[s.strip];
    const x0 = s.x;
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
    drawCrop(ctx, g, s, x, y, w, h, 1);
    ctx.strokeStyle = `rgba(255,255,255,${0.55 * (1 - p)})`;
    ctx.strokeRect(
      Math.round(x) - 0.5,
      Math.round(y) - 0.5,
      Math.round(w) + 1,
      Math.round(h) + 1,
    );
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
  const layers = useRef<{
    dim: HTMLCanvasElement;
    bright: HTMLCanvasElement;
    dpr: number;
  } | null>(null);
  const simRef = useRef<Sim>(newSim());
  const height = width < 520 ? 480 : tall ? 610 : 488;
  const geo = useMemo(
    () => (width === 0 ? null : computeGeometry(width, height)),
    [width, height],
  );

  // Build the static layers and draw a first frame.
  useEffect(() => {
    if (!geo || !canvasRef.current) return;
    let cancelled = false;
    const build = () => {
      if (cancelled || !canvasRef.current) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const make = (strength: number, chrome: boolean) => {
        const c = document.createElement("canvas");
        const ctx = setupCanvas(c, geo.w, geo.h);
        if (ctx) drawWall(ctx, geo, strength, chrome);
        return c;
      };
      layers.current = {
        dim: make(0.62, true),
        bright: make(1, false),
        dpr,
      };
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
      if (ctxRef.current)
        drawFrame(
          ctxRef.current,
          geo,
          sim,
          layers.current.dim,
          layers.current.bright,
          dpr,
        );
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
      const L = layers.current;
      if (!geo || !L || !ctxRef.current) return;
      step(simRef.current, geo, dt);
      drawFrame(ctxRef.current, geo, simRef.current, L.dim, L.bright, L.dpr);
      showNewest(geo, simRef.current);
    },
    [geo],
  );
  useAnimationFrame(onFrame, !!geo && inView && pageVisible && !reduced);

  return (
    <div ref={viewRef}>
      <div className="flex items-baseline justify-between gap-4 border-b border-white/[0.1] pb-2 font-mono text-[11px] text-gray-500 sm:text-xs">
        <span>
          <span className="text-gray-300">NestedDataset</span> · each band is
          one recording
        </span>
        <span className="text-gray-300">batch_size=32</span>
      </div>
      <div ref={wrapRef} className="relative mt-4" style={{ height }}>
        <canvas ref={canvasRef} aria-hidden className="absolute inset-0" />
        <p className="sr-only">
          An animation: windows of equal length are picked at random from
          recordings of five datasets (spiking, calcium imaging and iEEG), and
          each one is copied into a batch of 32 that then goes to the model.
        </p>
      </div>
      <p className="mt-3 font-mono text-[11px] break-words text-gray-500 sm:text-xs">
        newest window:{" "}
        <span ref={newestRef} className="text-[#c6bfa6]">
          …
        </span>
      </p>
      <p className="mt-2 text-[13px] text-gray-500">
        Recordings differ in length; every window has the same duration.
        Synthetic signals; the Perich session ids are real.
      </p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Section                                                                    */
/* -------------------------------------------------------------------------- */

const CODE = `root = "data/processed"
dataset = NestedDataset([
${GROUPS.map((g) => `    ${g.cls}(root${g.args ?? ""}),`).join("\n")}
], transform=transform)
sampler = RandomFixedWindowSampler(
    sampling_intervals=dataset.get_sampling_intervals("train"),
    window_length=1.0,
)
loader = DataLoader(
    dataset, sampler=sampler, batch_size=32, collate_fn=collate
)`;

function PipelineDemo() {
  return (
    <Slide id="multi-dataset">
      <div className="grid grid-cols-1 gap-x-12 gap-y-10 md:grid-cols-[minmax(0,11fr)_minmax(0,13fr)] md:items-center">
        <div>
          <Eyebrow>Multi-dataset training</Eyebrow>
          <Title>Train on many datasets with one DataLoader.</Title>
          <Lead className="mt-4">
            <C>NestedDataset</C> wraps several datasets into one, prefixing each
            recording id with its dataset's name. The same sampler and{" "}
            <C>DataLoader</C> then draw windows from every recording at once,
            across labs and modalities.
          </Lead>
          <Code code={CODE} className="mt-6" marks={["NestedDataset"]} />
        </div>
        <DatasetWall />
      </div>
    </Slide>
  );
}

export default PipelineDemo;
