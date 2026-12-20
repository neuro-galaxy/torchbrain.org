// Draws one frame of the stage from the scene parameters, in the visual
// language of the paper's figures: a `Data` box with one pastel lane per field
// (Figure 1), then the sampler, dataset, collate and model boxes (Figure 2).
// Layout is computed here too, from the stage size, so every element keeps
// its identity across scenes: positions and sizes are interpolated, nothing
// is swapped.

import type { SceneParams } from "./scenes";
import { easeInOut } from "./scenes";
import {
  DURATION,
  MAX_DUR,
  RECORDING_ID,
  SLICE,
  type Kind,
  type World,
  type WallRow,
} from "./world";
import {
  countEvents,
  countIntervals,
  countSamples,
  lowerBound,
} from "../lib/synth";

/* -------------------------------------------------------------------------- */
/* Colors and type (the paper figures' palette)                               */
/* -------------------------------------------------------------------------- */

type RGB = [number, number, number];
const hex = (h: string): RGB => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

// Keep in sync with the @theme block in src/index.css.
const INK = hex("#111318");
const MUTE = hex("#5d6470");
const FAINT = hex("#8b919b");
const WHITE: RGB = [255, 255, 255];
const BOX = hex("#f8f8f8"); // the figures' outer boxes
const NEST_FILL = hex("#eef4fb"); // Figure 2's Dataset, lightened

type TypeKey = "irregular" | "regular" | "interval" | "arraydict";
/** Pale lane fill per data type... */
const FILL: Record<TypeKey, RGB> = {
  irregular: hex("#fdf3d3"),
  regular: hex("#dde9f6"),
  interval: hex("#fbe0e1"),
  arraydict: hex("#e5f3d9"),
};
/** ...and the darker hue of its type label. */
const TYPE_INK: Record<TypeKey, RGB> = {
  irregular: hex("#9a6f00"),
  regular: hex("#2c64a0"),
  interval: hex("#c23a32"),
  arraydict: hex("#3b7f27"),
};
const TRACE = hex("#2b4f78");
const TRACE_2 = hex("#7d9bc0");
const TRIAL_FILL = hex("#f2a3a7");
const TRIAL_LINE = hex("#cf3f38");
const TINT = hex("#f8cf55"); // the slice window's warm tint
// Fields that are on disk and not read.
const GHOST = hex("#b4bac2");
const GHOST_FILL = hex("#f1f2f4");
const GHOST_LINE = hex("#9aa0a8");
// PyTorch's own parts in Figure 2 are gray.
const TORCH_FILL = hex("#efefef");
const TORCH_LINE = hex("#9aa0a8");
const TORCH_TEXT = hex("#6b7179");
const PAD_LINE = hex("#b9bec6");
const TOKEN = hex("#fbe8ad"); // a spike token: the spikes lane's yellow, a step deeper

function rgba(c: RGB, a = 1) {
  return `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${Math.max(0, Math.min(1, a))})`;
}
function mix(a: RGB, b: RGB, t: number): RGB {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}
const kindFill = (k: Kind) =>
  k === "irregular" ? FILL.irregular : FILL.regular;
const kindInk = (k: Kind) =>
  k === "irregular" ? TYPE_INK.irregular : TYPE_INK.regular;

const MONO = '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace';
const SANS =
  'Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif';
const fmt = (n: number) => n.toLocaleString("en-US");
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
/** Fades out over the first part of x in [0, 1]... */
const outFirst = (x: number) => 1 - clamp01(x / 0.42);
/** ...and fades in over the last part, so two labels never overlap. */
const inLast = (x: number) => clamp01((x - 0.58) / 0.42);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const glerp = (a: number, b: number, t: number) =>
  Math.exp(lerp(Math.log(a), Math.log(b), t));

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
const lerpRect = (a: Rect, b: Rect, t: number): Rect => ({
  x: lerp(a.x, b.x, t),
  y: lerp(a.y, b.y, t),
  w: lerp(a.w, b.w, t),
  h: lerp(a.h, b.h, t),
});
const grow = (r: Rect, dx: number, dy = dx): Rect => ({
  x: r.x - dx,
  y: r.y - dy,
  w: r.w + 2 * dx,
  h: r.h + 2 * dy,
});

/* -------------------------------------------------------------------------- */
/* Layout                                                                     */
/* -------------------------------------------------------------------------- */

interface Metrics {
  W: number;
  H: number;
  compact: boolean;
  fs: number; // label text
  mx: number; // stage edge -> outer boxes
  top: number;
  bottom: number;
  bp: number; // box padding
  titleH: number; // box title row
  titleY: number; // title baseline, from the box top
  titleSize: number;
  labelW: number; // lane label column (0: headers above the lanes)
  hh: number; // header above each lane (compact)
  gap: number; // between lanes
  inset: number; // lane frame -> data, vertical
  insetX: number; // lane frame -> data, horizontal
  trialsH: number;
  unitsH: number;
  axisH: number; // last lane -> units lane
  rx: number; // box radius
  lrx: number; // lane radius
}

function metrics(W: number, H: number): Metrics {
  const compact = W < 640;
  if (compact)
    return {
      W,
      H,
      compact,
      fs: 11,
      mx: 6,
      top: 6,
      bottom: 6,
      bp: 7,
      titleH: 26,
      titleY: 18,
      titleSize: 14,
      labelW: 0,
      hh: 15,
      gap: 3,
      inset: 3,
      insetX: 5,
      trialsH: 16,
      unitsH: 20,
      axisH: 40,
      rx: 9,
      lrx: 4,
    };
  const short = H < 760;
  return {
    W,
    H,
    compact,
    fs: 11.5,
    mx: 32,
    top: short ? 30 : 42,
    bottom: short ? 34 : 44,
    bp: 14,
    titleH: short ? 44 : 50,
    titleY: short ? 30 : 34,
    titleSize: 22,
    labelW: 196,
    hh: 0,
    gap: short ? 7 : 9,
    inset: 8,
    insetX: 16,
    trialsH: short ? 58 : 62,
    unitsH: short ? 68 : 72,
    axisH: short ? 56 : 62,
    rx: 14,
    lrx: 6,
  };
}

const LANES = ["spikes", "lfp", "hand", "trials"] as const;
type Lane = (typeof LANES)[number];
const LANE_TYPE_KEY: Record<Lane, TypeKey> = {
  spikes: "irregular",
  lfp: "regular",
  hand: "regular",
  trials: "interval",
};
const FULL_WEIGHT: Record<Lane, number> = {
  spikes: 0.5,
  lfp: 0.26,
  hand: 0.24,
  trials: 0,
};
const SLICED_WEIGHT: Record<Lane, number> = {
  spikes: 0.62,
  lfp: 0.2,
  hand: 0.18,
  trials: 0,
};
// Lanes inside the compressed strip, as fractions of its height.
const STRIP_FRAC: Record<Lane, [number, number]> = {
  spikes: [0, 0.53],
  lfp: [0.56, 0.75],
  hand: [0.78, 0.93],
  trials: [0.955, 1],
};

interface Stack {
  frames: Record<Lane, Rect>;
  data: Record<Lane, Rect>;
}

/** Lane frames (and the data area inside each) stacked to fill `region`. */
function laneStack(
  region: Rect,
  m: Metrics,
  weights: Record<Lane, number>,
  o: {
    labelW: number;
    hh: number;
    trialsH: number;
    gap: number;
    minH?: number;
  },
): Stack {
  const body = region.h - 4 * o.hh - 3 * o.gap - o.trialsH;
  // The traces keep a minimum height (their labels need it); the raster
  // takes what is left.
  const minH = o.minH ?? 8;
  const heights = {} as Record<Lane, number>;
  heights.lfp = Math.max(minH, body * weights.lfp);
  heights.hand = Math.max(minH, body * weights.hand);
  heights.spikes = Math.max(8, body - heights.lfp - heights.hand);
  heights.trials = o.trialsH;
  let y = region.y;
  const frames = {} as Record<Lane, Rect>;
  const data = {} as Record<Lane, Rect>;
  const left = o.labelW || m.insetX;
  for (const lane of LANES) {
    y += o.hh;
    const h = heights[lane];
    frames[lane] = { x: region.x, y, w: region.w, h };
    data[lane] = {
      x: region.x + left,
      y: y + m.inset,
      w: region.w - left - m.insetX,
      h: h - 2 * m.inset,
    };
    y += h + o.gap;
  }
  return { frames, data };
}

/** Scenes 0 to 3: the recording as the paper's Figure 1. */
function fullLayout(m: Metrics) {
  const box: Rect = {
    x: m.mx,
    y: m.top,
    w: m.W - 2 * m.mx,
    h: m.H - m.top - m.bottom,
  };
  const ix = box.x + m.bp;
  const iw = box.w - 2 * m.bp;
  const lanesY = box.y + m.titleH;
  const units: Rect = {
    x: ix,
    y: box.y + box.h - m.bp - m.unitsH,
    w: iw,
    h: m.unitsH,
  };
  const st = laneStack(
    { x: ix, y: lanesY, w: iw, h: units.y - m.axisH - lanesY },
    m,
    FULL_WEIGHT,
    { labelW: m.labelW, hh: m.hh, trialsH: m.trialsH, gap: m.gap },
  );
  return { box, units, ...st };
}

/** Scene 4: sampler row, the recording as a strip, the sliced view below. */
function sampLayout(m: Metrics) {
  const { compact } = m;
  const sampler: Rect = {
    x: m.mx,
    y: compact ? 6 : m.top - 14,
    w: compact ? 70 : 104,
    h: compact ? 21 : 30,
  };
  const boxY = sampler.y + sampler.h + (compact ? 7 : 14);
  const titleH = compact ? 21 : m.titleH;
  const stripH = compact
    ? 46
    : Math.round(Math.max(88, Math.min(150, m.H * 0.16)));
  const below = compact
    ? { gap: 5, band: 6, labels: 12, axis: 20, axisLabels: 12, pad: 6 }
    : { gap: 9, band: 10, labels: 18, axis: 32, axisLabels: 16, pad: 13 };
  const belowH =
    below.gap + below.band + below.axis + below.axisLabels + below.pad;
  const box: Rect = {
    x: m.mx,
    y: boxY,
    w: m.W - 2 * m.mx,
    h: titleH + stripH + belowH,
  };
  const strip: Rect = {
    x: box.x + m.bp,
    y: box.y + titleH,
    w: box.w - 2 * m.bp,
    h: stripH,
  };
  const funnel = compact ? 34 : m.H < 760 ? 44 : 56;
  const sliced: Rect = {
    x: m.mx,
    y: box.y + box.h + funnel,
    w: m.W - 2 * m.mx,
    h: m.H - m.bottom - (box.y + box.h + funnel),
  };
  return { sampler, box, strip, below, belowH, titleH, sliced, funnel };
}

function stripLanes(F: Rect): Record<Lane, Rect> {
  const out = {} as Record<Lane, Rect>;
  for (const lane of LANES) {
    const [a, b] = STRIP_FRAC[lane];
    out[lane] = { x: F.x, y: F.y + a * F.h, w: F.w, h: (b - a) * F.h };
  }
  return out;
}

interface WallLayout {
  rows: Rect[];
  frames: Rect[]; // one lane frame per dataset
  labels: { x: number; y: number; inline: boolean }[];
  bottom: number;
}

/**
 * The wall of recordings in `region`, one lane per dataset. With `labelW`,
 * dataset names sit in a column inside each lane; with `headerH`, above it;
 * with neither, none.
 */
function wallLayout(
  world: World,
  region: Rect,
  opts: {
    labelW: number;
    headerH: number;
    groupGap: number;
    maxPitch: number;
    gpad: number;
    alignTop?: boolean;
  },
): WallLayout {
  const nRows = world.rows.length;
  const nGroups = world.groups.length;
  const { labelW, headerH, groupGap, gpad } = opts;
  const fixed = nGroups * (headerH + 2 * gpad) + (nGroups - 1) * groupGap;
  const pitch = Math.min(opts.maxPitch, (region.h - fixed) / nRows);
  const rowH = Math.max(1.2, pitch * 0.62);
  const total = fixed + nRows * pitch;
  let y = region.y + (opts.alignTop ? 0 : Math.max(0, (region.h - total) / 2));
  const inner = labelW ? 0 : Math.min(8, region.w * 0.02);
  const x0 = region.x + (labelW || inner);
  // With a label column, the protagonist's row leaves room on its right for
  // the "← recording.h5" note.
  const w = labelW
    ? Math.min(
        region.w - labelW - 32,
        ((region.w - labelW - 128) * MAX_DUR) / DURATION,
      )
    : region.w - 2 * inner;
  const rows: Rect[] = new Array(nRows);
  const frames: Rect[] = [];
  const labels: WallLayout["labels"] = [];
  world.groups.forEach((g, gi) => {
    if (gi > 0) y += groupGap;
    if (headerH)
      labels.push({ x: region.x + 2, y: y + headerH - 5, inline: true });
    y += headerH;
    const frameY = y;
    if (!headerH) labels.push({ x: region.x + 12, y: y + 17, inline: false });
    y += gpad;
    for (const ri of g.rows) {
      const row = world.rows[ri];
      rows[ri] = {
        x: x0,
        y: y + (pitch - rowH) / 2,
        w: (row.duration / MAX_DUR) * w,
        h: rowH,
      };
      y += pitch;
    }
    y += gpad;
    frames.push({ x: region.x, y: frameY, w: region.w, h: y - frameY });
  });
  return { rows, frames, labels, bottom: y };
}

/* -------------------------------------------------------------------------- */
/* Time mapping with wrap-around (the hero drifts through the recording)      */
/* -------------------------------------------------------------------------- */

interface Seg {
  a: number; // data time
  b: number;
  v: number; // view offset of `a` from the view start
}

function segments(t0: number, span: number): Seg[] {
  const out: Seg[] = [];
  let v = 0;
  let t = t0;
  let guard = 0;
  while (v < span - 1e-9 && guard++ < 4) {
    const tm = ((t % DURATION) + DURATION) % DURATION;
    const len = Math.min(span - v, DURATION - tm);
    out.push({ a: tm, b: tm + len, v });
    v += len;
    t += len;
  }
  return out;
}

/* -------------------------------------------------------------------------- */
/* Drawing primitives                                                         */
/* -------------------------------------------------------------------------- */

interface Ctx {
  ctx: CanvasRenderingContext2D;
  dpr: number;
  m: Metrics;
}

const snap = (c: Ctx, x: number) => Math.round(x * c.dpr) / c.dpr;

interface TextOpts {
  align?: CanvasTextAlign;
  size?: number;
  weight?: number;
  sans?: boolean;
}

function font(c: Ctx, o: TextOpts = {}) {
  return `${o.weight ?? 400} ${o.size ?? c.m.fs}px ${o.sans ? SANS : MONO}`;
}

function text(
  c: Ctx,
  s: string,
  x: number,
  y: number,
  color: string,
  o: TextOpts = {},
) {
  const { ctx } = c;
  ctx.font = font(c, o);
  ctx.textAlign = o.align ?? "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

function textWidth(c: Ctx, s: string, o: TextOpts = {}) {
  c.ctx.font = font(c, o);
  return c.ctx.measureText(s).width;
}

function rrectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * A rounded box in the figures' style: fill, then an outline whose outer
 * edge sits on the device pixel grid.
 */
function drawBox(
  c: Ctx,
  r: Rect,
  o: {
    fill?: string;
    stroke?: string;
    lw?: number;
    rx?: number;
    dash?: number[];
  },
) {
  const { ctx } = c;
  if (r.w <= 0.5 || r.h <= 0.5) return;
  const lw = o.lw ?? 1.5;
  const x0 = snap(c, r.x);
  const y0 = snap(c, r.y);
  const x1 = snap(c, r.x + r.w);
  const y1 = snap(c, r.y + r.h);
  const rx = o.rx ?? 6;
  if (o.fill) {
    rrectPath(ctx, x0, y0, x1 - x0, y1 - y0, rx);
    ctx.fillStyle = o.fill;
    ctx.fill();
  }
  if (o.stroke) {
    rrectPath(
      ctx,
      x0 + lw / 2,
      y0 + lw / 2,
      x1 - x0 - lw,
      y1 - y0 - lw,
      Math.max(0, rx - lw / 2),
    );
    ctx.strokeStyle = o.stroke;
    ctx.lineWidth = lw;
    if (o.dash) ctx.setLineDash(o.dash);
    ctx.stroke();
    if (o.dash) ctx.setLineDash([]);
  }
}

function clipRect(c: Ctx, r: Rect) {
  c.ctx.save();
  c.ctx.beginPath();
  c.ctx.rect(r.x, r.y, r.w, r.h);
  c.ctx.clip();
}

/** A solid arrowhead, as in the paper's figures. */
function arrowHead(
  c: Ctx,
  x: number,
  y: number,
  dir: "right" | "down",
  color: string,
  size = 9,
) {
  const { ctx } = c;
  ctx.fillStyle = color;
  ctx.beginPath();
  if (dir === "right") {
    ctx.moveTo(x, y);
    ctx.lineTo(x - size, y - size / 2);
    ctx.lineTo(x - size, y + size / 2);
  } else {
    ctx.moveTo(x, y);
    ctx.lineTo(x - size / 2, y - size);
    ctx.lineTo(x + size / 2, y - size);
  }
  ctx.closePath();
  ctx.fill();
}

/** Diagonal hatching inside r (padding cells). */
function hatch(c: Ctx, r: Rect, color: string) {
  const { ctx } = c;
  clipRect(c, r);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.beginPath();
  const step = 4;
  for (let d = -r.h; d < r.w; d += step) {
    ctx.moveTo(r.x + d, r.y + r.h);
    ctx.lineTo(r.x + d + r.h, r.y);
  }
  ctx.stroke();
  ctx.restore();
}

/* -------------------------------------------------------------------------- */
/* Data marks                                                                 */
/* -------------------------------------------------------------------------- */

interface Marks {
  spikes: string;
  keep?: number; // fraction of spikes drawn
  lfp: string;
  hand: [string, string];
  trialFill: string;
  trialLine: string;
}

function marks(ghost: number, alpha = 1): Marks {
  const g = (c: RGB, a = 1) => rgba(mix(c, GHOST, ghost), a * alpha);
  return {
    spikes: g(INK, 0.9),
    lfp: g(TRACE),
    hand: [g(TRACE), g(TRACE_2)],
    trialFill: rgba(mix(TRIAL_FILL, GHOST_FILL, ghost), alpha),
    trialLine: g(TRIAL_LINE),
  };
}
const INK_MARKS = marks(0);

/** Spike raster of the protagonist in rect r, for view [t0, t0 + span). */
function drawSpikes(
  c: Ctx,
  world: World,
  r: Rect,
  t0: number,
  span: number,
  color: string,
  keep = 1,
) {
  const { ctx } = c;
  const { spikeTimes, spikeUnits, numUnits } = world.rec;
  // Where rows are only a pixel or two tall, draw a fixed subset of the
  // spikes so the raster stays a light texture instead of a black band.
  const keepN = Math.round(keep * 64);
  const rowH = r.h / numUnits;
  // A magnified view (a short span) gets bolder ticks, like a zoomed figure.
  const zoomed = span <= 2.5;
  const tickH =
    rowH > 2.5
      ? Math.max(1, rowH * (zoomed ? 0.84 : 0.72))
      : Math.max(0.6, rowH);
  const px = 1 / c.dpr;
  const tickW =
    rowH < 2.5 ? px * Math.max(1, Math.floor(c.dpr / 2)) : zoomed ? 1.5 : 1;
  const k = r.w / span;
  // In the close-up, each unit owns a whole-pixel row and its ticks fill it
  // (minus a pixel), so the raster reads as one even when sparse.
  const gridRow = zoomed && rowH >= 2;
  const zw = Math.max(1, Math.round(1.5 * c.dpr)) / c.dpr;
  if (gridRow) {
    // Faint bands on every other unit row: the grid the ticks sit on.
    ctx.fillStyle = rgba(INK, 0.04);
    for (let u = 0; u < numUnits; u += 2) {
      const ya = Math.round(r.y + u * rowH);
      const yb = Math.round(r.y + (u + 1) * rowH);
      ctx.fillRect(Math.round(r.x), ya, Math.round(r.w), yb - ya);
    }
  }
  ctx.fillStyle = color;
  for (const s of segments(t0, span)) {
    const i0 = lowerBound(spikeTimes, s.a);
    const i1 = lowerBound(spikeTimes, s.b);
    for (let i = i0; i < i1; i++) {
      if (keepN < 64 && ((i * 37) & 63) >= keepN) continue;
      const x = snap(c, r.x + (s.v + spikeTimes[i] - s.a) * k);
      if (gridRow) {
        const u = spikeUnits[i];
        const ya = Math.round(r.y + u * rowH);
        const yb = Math.round(r.y + (u + 1) * rowH);
        ctx.fillRect(x, ya, zw, Math.max(1, yb - ya - 1));
      } else {
        const y = snap(c, r.y + spikeUnits[i] * rowH + (rowH - tickH) / 2);
        ctx.fillRect(x, y, tickW, tickH);
      }
    }
  }
}

/** Regular signals (one band per channel, or overlaid) in rect r. */
function drawTraces(
  c: Ctx,
  r: Rect,
  channels: Float32Array[],
  rate: number,
  t0: number,
  span: number,
  colors: string[],
  amp: number,
  overlay = false,
  lw = 1.1,
) {
  const { ctx } = c;
  ctx.lineWidth = lw;
  ctx.lineJoin = "round";
  const n = channels.length;
  const k = r.w / span;
  // Few enough samples to see: draw them as dots, like the paper's cursor.
  const dots = rate / k <= 1 / 6;
  // Draw the second (lighter) channel first when overlaid.
  const order = overlay
    ? channels.map((_, i) => n - 1 - i)
    : channels.map((_, i) => i);
  for (const ch of order) {
    const x = channels[ch];
    const color = colors[ch % colors.length];
    const bandH = overlay ? r.h : r.h / n;
    const cy = overlay ? r.y + r.h / 2 : r.y + bandH * (ch + 0.5);
    ctx.strokeStyle = color;
    ctx.beginPath();
    for (const s of segments(t0, span)) {
      const i0 = Math.max(0, Math.floor(s.a * rate));
      const i1 = Math.min(x.length - 1, Math.ceil(s.b * rate));
      const step = Math.max(1, Math.floor((i1 - i0) / (r.w * 1.5)));
      let first = true;
      for (let i = i0; i <= i1; i += step) {
        const px = r.x + (s.v + i / rate - s.a) * k;
        const py = cy - x[i] * bandH * amp;
        if (first) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
        first = false;
      }
    }
    ctx.stroke();
    if (dots && overlay && ch === 0) {
      ctx.fillStyle = color;
      for (const s of segments(t0, span)) {
        const i0 = Math.max(0, Math.ceil(s.a * rate));
        const i1 = Math.min(x.length - 1, Math.floor(s.b * rate));
        for (let i = i0; i <= i1; i += 2) {
          const px = r.x + (s.v + i / rate - s.a) * k;
          const py = cy - x[i] * bandH * amp;
          ctx.beginPath();
          ctx.arc(px, py, 1.9, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
}

function drawTrials(
  c: Ctx,
  world: World,
  r: Rect,
  t0: number,
  span: number,
  fill: string,
  line: string,
) {
  const { ctx } = c;
  const k = r.w / span;
  const h = Math.min(r.h, 22);
  const y = snap(c, r.y + (r.h - h) / 2);
  const outlined = h >= 5;
  for (const s of segments(t0, span)) {
    for (const iv of world.rec.trials) {
      if (iv.end <= s.a || iv.start >= s.b) continue;
      const a = Math.max(iv.start, s.a);
      const b = Math.min(iv.end, s.b);
      const x0 = snap(c, r.x + (s.v + a - s.a) * k);
      const x1 = snap(c, r.x + (s.v + b - s.a) * k);
      const w = Math.max(1, x1 - x0 - 2);
      if (outlined) {
        drawBox(
          c,
          { x: x0, y, w, h: Math.round(h) },
          { fill, stroke: line, lw: 1.2, rx: 3 },
        );
      } else {
        ctx.fillStyle = line;
        ctx.fillRect(x0, y, w, Math.max(1, h));
      }
    }
  }
}

/** All lanes of the protagonist. */
function drawRecording(
  c: Ctx,
  world: World,
  L: Record<Lane, Rect>,
  t0: number,
  span: number,
  mk: Marks,
  only?: Set<Lane>,
) {
  const { rec } = world;
  const want = (l: Lane) => !only || only.has(l);
  if (want("spikes"))
    drawSpikes(c, world, L.spikes, t0, span, mk.spikes, mk.keep);
  if (want("lfp"))
    drawTraces(
      c,
      L.lfp,
      rec.lfp,
      rec.lfpRate,
      t0,
      span,
      [mk.lfp],
      0.4,
      false,
      L.lfp.h < 40 ? 0.8 : 1.1,
    );
  if (want("hand"))
    drawTraces(
      c,
      L.hand,
      rec.handVel,
      rec.handRate,
      t0,
      span,
      mk.hand,
      0.42,
      true,
      L.hand.h < 40 ? 0.9 : 1.3,
    );
  if (want("trials"))
    drawTrials(c, world, L.trials, t0, span, mk.trialFill, mk.trialLine);
}

/** One recording of another dataset, drawn small. */
function drawWallRow(c: Ctx, row: WallRow, r: Rect, color: string) {
  const { ctx, m } = c;
  if (r.y > m.H || r.y + r.h < 0 || r.x > m.W || r.x + r.w < 0) return;
  const k = r.w / row.duration;
  if (row.events) {
    ctx.fillStyle = color;
    const sub = r.h / row.events.length;
    const tickH = Math.max(0.6, sub * 0.8);
    const tw = r.h < 14 ? 1 / c.dpr : 1;
    const ta = Math.max(0, -r.x / k);
    const tb = Math.min(row.duration, (m.W - r.x) / k);
    // Thin rows show every other spike, so they stay light.
    const every = sub < 4 ? 2 : 1;
    row.events.forEach((ev, j) => {
      const y = r.y + j * sub + (sub - tickH) / 2;
      const i0 = lowerBound(ev, ta);
      const i1 = lowerBound(ev, tb);
      for (let i = i0; i < i1; i++) {
        if (every > 1 && (i + j) % every) continue;
        ctx.fillRect(snap(c, r.x + ev[i] * k), y, tw, tickH);
      }
    });
  } else if (row.trace && row.rate) {
    const x = row.trace;
    const ia = Math.max(0, Math.floor((-r.x / k) * row.rate));
    const ib = Math.min(x.length - 1, Math.ceil(((m.W - r.x) / k) * row.rate));
    const step = Math.max(1, Math.floor((ib - ia) / Math.max(8, r.w)));
    ctx.strokeStyle = color;
    ctx.lineWidth = r.h < 14 ? 0.8 : 1;
    ctx.lineJoin = "round";
    ctx.beginPath();
    for (let i = ia; i <= ib; i += step) {
      const px = r.x + (i / row.rate) * k;
      const py = r.y + r.h - x[i] * r.h;
      if (i === ia) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
}

/** Train / valid / test intervals under a row, as Interval blocks. */
function drawSplits(
  c: Ctx,
  row: WallRow,
  r: Rect,
  gap: number,
  h: number,
  alpha: number,
) {
  const { ctx } = c;
  const y = r.y + r.h + gap;
  const blocks = h >= 5;
  for (const s of row.splits) {
    const x0 = r.x + (s.start / row.duration) * r.w;
    const x1 = r.x + (s.end / row.duration) * r.w;
    const train = s.name === "train";
    if (blocks) {
      drawBox(
        c,
        { x: x0, y, w: Math.max(0, x1 - x0 - 2), h },
        train
          ? {
              fill: rgba(TRIAL_FILL, alpha),
              stroke: rgba(TRIAL_LINE, alpha),
              lw: 1.2,
              rx: 2.5,
            }
          : {
              fill: rgba(WHITE, alpha),
              stroke: rgba(FAINT, alpha),
              lw: 1,
              rx: 2.5,
            },
      );
    } else if (train) {
      // On the wall: a pale hairline, so it does not compete with the data.
      ctx.fillStyle = rgba(TRIAL_LINE, (h < 2 ? 0.22 : 0.5) * alpha);
      ctx.fillRect(
        x0,
        y,
        Math.max(0, x1 - x0 - 1),
        h < 2 ? 1 / c.dpr : Math.max(1 / c.dpr, h),
      );
    }
  }
}

/** Fade in fast, hold, fade out. */
function envelope(age: number, life: number, hold = 0.45) {
  if (age < 0 || age > life) return 0;
  const fadeIn = 0.12;
  const fadeOutStart = life * hold;
  if (age < fadeIn) return age / fadeIn;
  if (age > fadeOutStart)
    return 1 - (age - fadeOutStart) / (life - fadeOutStart);
  return 1;
}

/** A sampled window: warm tint, dashed dark edge (the paper's slice window). */
function windowBox(c: Ctx, r: Rect, a: number, lw = 1.5, tint = 0.42) {
  const { ctx } = c;
  if (a <= 0.01) return;
  const x0 = snap(c, r.x);
  const x1 = Math.max(x0 + 2, snap(c, r.x + r.w));
  const y0 = snap(c, r.y);
  const y1 = snap(c, r.y + r.h);
  ctx.save();
  ctx.globalCompositeOperation = "multiply";
  ctx.fillStyle = rgba(TINT, tint * a);
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  ctx.restore();
  ctx.strokeStyle = rgba(INK, a);
  ctx.lineWidth = lw;
  ctx.setLineDash(lw >= 1.5 ? [5, 4] : [3, 2.5]);
  ctx.strokeRect(x0 + lw / 2, y0 + lw / 2, x1 - x0 - lw, y1 - y0 - lw);
  ctx.setLineDash([]);
}

/* -------------------------------------------------------------------------- */
/* Labels                                                                     */
/* -------------------------------------------------------------------------- */

const LANE_NAME: Record<Lane, string> = {
  spikes: "spikes",
  lfp: "lfp",
  hand: "hand.vel",
  trials: "trials",
};
const LANE_TYPE: Record<Lane, string> = {
  spikes: "IrregularTimeSeries",
  lfp: "RegularTimeSeries · 250 Hz",
  hand: "RegularTimeSeries · 100 Hz",
  trials: "Interval",
};

/**
 * A lane's label: in the label column (name, type, a third line), or on a
 * header line above the lane (name and type left, third line right).
 */
function laneLabel(
  c: Ctx,
  frame: Rect,
  name: string,
  type: { s: string; color: RGB; a: number },
  third: { s: string; color: RGB; a: number }[],
  a: number,
  column: boolean,
  nameSize?: number,
) {
  const { m } = c;
  if (a <= 0.01) return;
  if (column) {
    const ns = nameSize ?? 15;
    const x = frame.x + 14;
    const t3 = Math.max(0, ...third.map((t) => t.a));
    const hasType = type.s !== "";
    // Centered as a block; it shifts up a little when a third line shows.
    const lines = (hasType ? lerp(1, 2, type.a) : 1) + t3;
    const lh = 14.5;
    const top = frame.y + frame.h / 2 - ((lines - 1) * lh) / 2;
    text(c, name, x, top + ns * 0.34, rgba(INK, a), {
      weight: 700,
      size: ns,
    });
    if (hasType && type.a > 0.01)
      text(c, type.s, x, top + lh + 4, rgba(type.color, type.a * a), {
        size: m.fs - 0.5,
      });
    const y3 = top + (hasType ? 2 : 1) * lh + 4;
    for (const t of third)
      if (t.a > 0.01)
        text(c, t.s, x, y3, rgba(t.color, t.a * a), { size: m.fs - 0.5 });
    return;
  }
  const y = frame.y - 4;
  text(c, name, frame.x + 1, y, rgba(INK, a), { weight: 700 });
  if (type.a > 0.01) {
    const nx = frame.x + 1 + textWidth(c, name, { weight: 700 }) + 7;
    text(c, type.s, nx, y, rgba(type.color, type.a * a));
  }
  for (const t of third)
    if (t.a > 0.01)
      text(c, t.s, frame.x + frame.w - 1, y, rgba(t.color, t.a * a), {
        align: "right",
      });
}

/** The figures' box title: a bold mono name and a quiet subtitle. */
function boxTitle(
  c: Ctx,
  box: Rect,
  name: string,
  subs: { s: string; a: number; mono?: boolean }[],
  a: number,
  size = c.m.titleSize,
  y = box.y + c.m.titleY,
) {
  const { m } = c;
  if (a <= 0.01) return;
  const x = box.x + m.bp + (m.compact ? 0 : 2);
  text(c, name, x, y, rgba(INK, a), { weight: 700, size });
  const nw = textWidth(c, name, { weight: 700, size });
  for (const sub of subs) {
    if (sub.a <= 0.01) continue;
    text(
      c,
      sub.s,
      x + nw + (m.compact ? 8 : 14),
      y - (m.compact ? 0 : 1),
      rgba(MUTE, a * sub.a),
      {
        sans: !sub.mono,
        size: sub.mono ? m.fs : m.compact ? 12 : 14.5,
      },
    );
  }
}

/* -------------------------------------------------------------------------- */
/* The frame                                                                  */
/* -------------------------------------------------------------------------- */

export interface FrameOpts {
  W: number;
  H: number;
  dpr: number;
  time: number; // seconds, for ambient motion (frozen under reduced motion)
}

// Sampler on the protagonist (scene 4): one new window every 1/REC_RATE s.
const REC_RATE = 0.85;
const REC_LIFE = 3.4;
// Sampler over the wall (scene 5).
const WALL_RATE = 6;
const WALL_LIFE = 2.6;

export function drawFrame(
  ctx: CanvasRenderingContext2D,
  world: World,
  P: SceneParams,
  o: FrameOpts,
) {
  const m = metrics(o.W, o.H);
  const c: Ctx = { ctx, dpr: o.dpr, m };
  ctx.clearRect(0, 0, o.W, o.H);

  const { W, H, compact } = m;
  const time = o.time;
  const w = P.wall;
  const toB = P.batch;
  // The wall settles into its column first, then the batch comes in.
  const toW = easeInOut(clamp01(toB / 0.6));
  const s = P.strip;
  const heroIdx = world.groups[0].rows[0];
  const SL = sampLayout(m);
  const FL = fullLayout(m);

  /* ------------------------------ wall layouts ---------------------------- */

  // NestedDataset box: the whole stage below the sampler row (scene 5), then
  // a column on the left (desktop) or a band at the top (phone) for the batch.
  // Below the sampler, with room for Figure 2's arrow between them.
  const arrowGap = compact ? 10 : 16;
  const nestTop = SL.box.y + arrowGap;
  const nestA: Rect = {
    x: m.mx,
    y: nestTop,
    w: W - 2 * m.mx,
    h: H - m.bottom - nestTop,
  };
  const nestTitleH = compact ? 21 : m.titleH;
  const bracketH = compact ? 34 : 56;
  const nestB: Rect = compact
    ? { x: m.mx, y: 6, w: W - 2 * m.mx, h: Math.round(H * 0.21) }
    : {
        x: m.mx,
        y: nestTop,
        w: Math.round(W * 0.37) - m.mx,
        h: H - m.bottom - bracketH - nestTop,
      };
  const regionA: Rect = {
    x: nestA.x + m.bp,
    y: nestA.y + nestTitleH,
    w: nestA.w - 2 * m.bp,
    h: nestA.h - nestTitleH - m.bp,
  };
  const nestTitleB = compact ? 19 : 34;
  const regionB: Rect = {
    x: nestB.x + (compact ? 6 : 10),
    y: nestB.y + nestTitleB,
    w: nestB.w - (compact ? 12 : 20),
    h: nestB.h - nestTitleB - (compact ? 6 : 10),
  };
  // Dataset names get a column wide enough for the longest id; on narrow
  // stages they go above their lanes instead.
  const idW = Math.max(
    ...world.groups.map((g) =>
      Math.max(
        textWidth(c, g.id, { size: m.fs - 0.5, weight: 700 }),
        textWidth(
          c,
          `${g.modality.toLowerCase()}${g.count ? ` · ${fmt(g.count)} ${g.noun}` : ""}`,
          { size: m.fs - 0.5 },
        ),
      ),
    ),
  );
  const labelCol = !compact && regionA.w - (idW + 34) >= 420;
  const wallA = wallLayout(
    world,
    regionA,
    labelCol
      ? { labelW: idW + 34, headerH: 0, groupGap: 7, maxPitch: 19, gpad: 7 }
      : {
          labelW: 0,
          headerH: compact ? 13 : 18,
          groupGap: compact ? 4 : 3,
          maxPitch: compact ? 9 : 14,
          gpad: compact ? 1.5 : 3,
        },
  );
  const wallB = wallLayout(world, regionB, {
    labelW: 0,
    headerH: 0,
    groupGap: compact ? 2 : 6,
    maxPitch: compact ? 12 : 22,
    gpad: compact ? 1 : 3,
    alignTop: true,
  });
  const wallRows = wallA.rows.map((r, i) => lerpRect(r, wallB.rows[i], toW));
  const wallFrames = wallA.frames.map((r, i) =>
    lerpRect(r, wallB.frames[i], toW),
  );
  const nest = lerpRect(nestA, nestB, toW);
  const RA = wallRows[heroIdx];

  // Camera: the protagonist's strip S pulls back to its slot RA on the wall.
  const S = SL.strip;
  const R: Rect = {
    x: lerp(S.x, RA.x, w),
    w: glerp(S.w, RA.w, w),
    y: 0,
    h: glerp(S.h, RA.h, w),
  };
  R.y = lerp(S.y + S.h / 2, RA.y + RA.h / 2, w) - R.h / 2;
  const sx = R.w / RA.w;
  const sy = R.h / RA.h;
  const camX = (x: number) => R.x + (x - RA.x) * sx;
  const camY = (y: number) => R.y + R.h / 2 + (y - (RA.y + RA.h / 2)) * sy;
  const cam = (r: Rect): Rect => ({
    x: camX(r.x),
    y: camY(r.y),
    w: r.w * sx,
    h: r.h * sy,
  });

  /* ------------------------------ lanes ----------------------------------- */

  const strip = stripLanes(R);
  const L = {} as Record<Lane, Rect>;
  const F = {} as Record<Lane, Rect>;
  for (const lane of LANES) {
    L[lane] = lerpRect(FL.data[lane], strip[lane], s);
    F[lane] = lerpRect(FL.frames[lane], grow(strip[lane], 0, 0), s);
  }

  // Hero drift: wraps through the recording, settles at t0 = 0.
  let drift = (time * 0.28) % DURATION;
  if (drift > DURATION / 2) drift -= DURATION;
  const t0 = drift * P.alive;
  const span = P.span;
  const tx = (r: Rect, t: number) => r.x + ((t - t0) / span) * r.w;

  const headerA = 1 - clamp01(s * 1.7);
  const lazy = P.lazy;
  const wallA_ = clamp01(w * 3);
  const wallDim = 1 - 0.45 * toB - 0.1 * P.pad;
  const B = SL.below;
  const gapU = lerp(B.gap, 1.5, w);
  const bandH = glerp(B.band, 1.5, w);
  const lanesBot = L.trials.y + L.trials.h;
  const framesBot = F.trials.y + F.trials.h;

  /* ------------------------------ NestedDataset (behind) ------------------ */

  if (w > 0.001) {
    // Rows come in as the camera pulls back; the boxes only once they are
    // close to their final size (zoomed in, they would flood the stage).
    const na = easeInOut(clamp01((w - 0.32) / 0.4));
    // Outlines come in a little earlier, so the pull-back never shows loose
    // marks on white.
    const oa = easeInOut(clamp01((w - 0.18) / 0.35));
    const ra = easeInOut(clamp01((w - 0.15) / 0.5)) * wallA_;
    const nb = cam(nest);
    drawBox(c, nb, {
      fill: rgba(NEST_FILL, na),
      stroke: rgba(INK, oa),
      lw: 2,
      rx: m.rx,
    });
    // One lane per dataset.
    world.groups.forEach((g, gi) => {
      const fr = cam(wallFrames[gi]);
      drawBox(c, fr, {
        fill: rgba(kindFill(g.kind), Math.max(na, 0.6 * oa)),
        stroke: rgba(INK, oa * lerp(1, 0.8, toW)),
        lw: lerp(1.3, 1, toW),
        rx: compact || toW > 0.5 ? 3 : 5,
      });
    });
    // The other recordings, and their splits.
    const sp = rgba(MUTE, 0.62 * ra * wallDim);
    const tr = rgba(TRACE, 0.6 * ra * wallDim);
    world.rows.forEach((row, ri) => {
      if (row.hero) return;
      drawWallRow(c, row, cam(wallRows[ri]), row.events ? sp : tr);
    });
    world.rows.forEach((row, ri) => {
      if (row.hero) return;
      const r = cam(wallRows[ri]);
      const k = r.h / R.h || 1;
      // Splits on the wall are a pale hairline at any zoom.
      drawSplits(c, row, r, gapU * k, 1, ra * wallDim);
    });
    // Title.
    const ta = easeInOut(clamp01((w - 0.7) / 0.3));
    if (ta > 0.01) {
      const full = !compact && nb.w > 440;
      const name = full
        ? "torch_brain.datasets.NestedDataset"
        : "NestedDataset";
      const size = compact ? 12 : lerp(17, 13, toW);
      const y = nb.y + (compact ? 14 : lerp(m.titleY, 23, toW));
      text(
        c,
        name,
        nb.x + (compact ? 7 : lerp(m.bp + 2, 10, toW)),
        y,
        rgba(INK, ta),
        {
          weight: 700,
          size,
        },
      );
    }
  }

  /* ------------------------------ the Data box ---------------------------- */

  // The box wraps the recording; in scene 4 it wraps the strip, and in scene 5
  // it shrinks to a mark around the recording's row on the wall.
  const stripBox: Rect = {
    x: R.x - m.bp,
    y: R.y - SL.titleH,
    w: R.w + 2 * m.bp,
    h: SL.titleH + R.h + SL.belowH,
  };
  const mark: Rect = grow(
    { x: R.x, y: R.y, w: R.w, h: R.h + gapU + bandH },
    compact ? 2.5 : 4,
  );
  const box = lerpRect(FL.box, lerpRect(stripBox, mark, w), s);
  const markA = (1 - toB) * (compact ? 1 - 0.4 * w : 1);
  drawBox(c, box, {
    fill: rgba(BOX, 1 - w),
    stroke: rgba(INK, lerp(1, 0.9, w) * markA),
    lw: lerp(2, 1.5, w),
    rx: lerp(m.rx, 3, w),
  });
  {
    const a = 1 - clamp01(w * 2.5);
    const subFull = compact ? "" : "one recording, stored once (HDF5)";
    const subStrip = compact
      ? RECORDING_ID.replace("_center_out_reaching", "_…")
      : RECORDING_ID;
    boxTitle(
      c,
      box,
      "Data",
      [
        { s: subFull, a: outFirst(s) },
        { s: subStrip, a: inLast(s), mono: true },
      ],
      a,
      lerp(m.titleSize, compact ? 13 : 18, s),
      box.y + lerp(m.titleY, compact ? 15 : SL.titleH - 16, s),
    );
  }

  // The units table: static metadata, with no time axis.
  const unitsA = (1 - clamp01(s * 2.5)) * (1 - w);
  if (unitsA > 0.01) {
    const u: Rect = {
      ...FL.units,
      y: box.y + box.h - m.bp - FL.units.h,
    };
    const ua = unitsA;
    drawBox(c, u, {
      fill: rgba(mix(FILL.arraydict, GHOST_FILL, lazy), ua),
      stroke: rgba(mix(INK, GHOST_LINE, lazy), ua),
      lw: 1.5,
      rx: m.lrx,
      dash: lazy > 0.5 ? [4, 3] : undefined,
    });
    const tA = P.types;
    if (m.labelW) {
      laneLabel(
        c,
        u,
        "units",
        { s: "ArrayDict", color: TYPE_INK.arraydict, a: tA },
        [
          { s: "(no time axis)", color: MUTE, a: tA * outFirst(lazy) },
          { s: "not read", color: MUTE, a: inLast(lazy) },
        ],
        ua,
        true,
      );
      // The table, as in the paper.
      const dx = u.x + m.labelW;
      const dw = u.w - m.labelW - m.insetX;
      const cols = [0, 0.3, 0.58].map((f) => dx + f * dw);
      const ink = rgba(mix(INK, GHOST, lazy), ua);
      const y0 = u.y + 19;
      ["id", "region", "type"].forEach((h, i) =>
        text(c, h, cols[i], y0, ink, { weight: 700, size: m.fs - 0.5 }),
      );
      ctx.fillStyle = rgba(mix(TYPE_INK.arraydict, GHOST, lazy), 0.55 * ua);
      ctx.fillRect(dx, snap(c, y0 + 5), dw, 1);
      [
        ["u0", "M1", "SU"],
        ["u1", "PMd", "MU"],
      ].forEach((row, r) =>
        row.forEach((v, i) =>
          text(c, v, cols[i], y0 + 20 + r * 15, ink, { size: m.fs - 0.5 }),
        ),
      );
      text(c, "⋮", cols[0] + 1, y0 + 46, rgba(mix(MUTE, GHOST, lazy), ua), {
        size: 10,
      });
    } else {
      const y = u.y + u.h / 2 + 4;
      text(c, "units", u.x + 6, y, rgba(INK, ua), { weight: 700 });
      const nx = u.x + 6 + textWidth(c, "units", { weight: 700 }) + 7;
      text(c, "ArrayDict", nx, y, rgba(TYPE_INK.arraydict, tA * ua));
      text(
        c,
        lazy > 0.5 ? "not read" : "(no time axis)",
        u.x + u.w - 6,
        y,
        rgba(MUTE, tA * ua * (lazy > 0.5 ? inLast(lazy) : outFirst(lazy))),
        { align: "right" },
      );
    }
  }

  /* ------------------------------ lane frames ----------------------------- */

  const frameA = 1 - clamp01(w * 2.2);
  if (frameA > 0.01) {
    for (const lane of LANES) {
      const tk = LANE_TYPE_KEY[lane];
      drawBox(c, F[lane], {
        fill: rgba(mix(FILL[tk], GHOST_FILL, lazy), frameA),
        stroke: rgba(mix(INK, GHOST_LINE, lazy), frameA),
        lw: lerp(1.5, 1, s),
        rx: Math.min(m.lrx, F[lane].h / 3),
        dash: lazy > 0.5 ? [4, 3] : undefined,
      });
    }
  }

  /* ------------------------------ the recording --------------------------- */

  const sl = P.slice;
  const winMid = (SLICE.start + SLICE.end) / 2;
  const winA = winMid - (winMid - SLICE.start) * sl;
  const winB = winMid + (SLICE.end - winMid) * sl;
  const xa = tx(L.spikes, winA);
  const xb = tx(L.spikes, winB);
  const recFade = lerp(1, 0.85, w) * lerp(1, wallDim, w);
  const mk = marks(lazy, recFade);
  // The compressed strip packs 60 s of spikes: a dark gray and a subset keep
  // it a light texture; on the wall it matches its neighbors.
  mk.spikes = rgba(
    mix(mix(INK, MUTE, s), GHOST, lazy),
    lerp(0.9, 0.7, s) * lerp(1, 0.75, w) * recFade,
  );
  mk.keep = lerp(lerp(1, 0.4, s), 0.14, w);
  if (w > 0) {
    const tw = rgba(TRACE, lerp(1, 0.55, w) * recFade);
    mk.lfp = tw;
    mk.hand = [tw, rgba(TRACE_2, lerp(1, 0.5, w) * recFade)];
    mk.trialLine = rgba(TRIAL_LINE, lerp(1, 0.22, w) * recFade);
  }

  const lanesTop = F.spikes.y;
  const dimA = P.dim * headerA;
  if (dimA > 0.01 && sl > 0.01) {
    // Outside the window: lighter. Inside: full strength.
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, xa, H);
    ctx.rect(xb, 0, W - xb, H);
    ctx.clip();
    ctx.globalAlpha = 1 - 0.68 * dimA;
    drawRecording(c, world, L, t0, span, mk);
    ctx.restore();
    clipRect(c, { x: xa, y: 0, w: xb - xa, h: H });
    drawRecording(c, world, L, t0, span, mk);
    ctx.restore();
  } else {
    drawRecording(c, world, L, t0, span, mk);
  }

  // Lazy read: the touched fields fill in, inside the window only.
  if (lazy > 0.01 && P.loaded > 0.001 && headerA > 0.01) {
    const end = SLICE.start + (SLICE.end - SLICE.start) * P.loaded;
    const only = new Set<Lane>(["spikes", "hand"]);
    const la = clamp01(lazy * 1.6) * headerA;
    for (const lane of only) {
      const fr = F[lane];
      clipRect(c, {
        x: tx(L.spikes, SLICE.start),
        y: fr.y - 2,
        w: tx(L.spikes, end) - tx(L.spikes, SLICE.start),
        h: fr.h + 4,
      });
      ctx.globalAlpha = la;
      drawBox(c, fr, {
        fill: rgba(FILL[LANE_TYPE_KEY[lane]]),
        stroke: rgba(INK),
        lw: 1.5,
        rx: m.lrx,
      });
      drawRecording(c, world, L, t0, span, INK_MARKS, new Set([lane]));
      ctx.globalAlpha = 1;
      ctx.restore();
    }
  }

  /* ------------------------------ the slice window (scenes 2, 3) ---------- */

  const axisFull = framesBot + (compact ? 9 : 15);
  if (sl > 0.01 && headerA > 0.01) {
    const a = sl * headerA;
    const top = lanesTop - (compact ? 1 : 7);
    const bot = axisFull + (compact ? 3 : 5);
    windowBox(
      c,
      { x: xa, y: top, w: xb - xa, h: bot - top },
      a,
      compact ? 1.2 : 1.6,
      // Lighter while reading lazily, so read and unread fields stand apart.
      (0.42 * P.dim + 0.12 * (1 - P.dim)) * (1 - 0.65 * lazy),
    );
    // The call stays where the window ends up, so it never slides into the
    // title row's other labels.
    const xCall = tx(L.spikes, SLICE.start);
    text(c, "data.slice(4.0, 6.0)", xCall, FL.box.y + m.titleY, rgba(INK, a), {
      weight: 700,
      size: compact ? 11 : 12.5,
    });
  }

  /* ------------------------------ lane labels ----------------------------- */

  if (headerA > 0.01) {
    const rc = world.sliceCounts;
    const readouts: Record<Lane, string> = {
      spikes: `${fmt(rc.spikes)} spikes`,
      lfp: `${fmt(rc.lfp)} samples × 3`,
      hand: `${fmt(rc.hand)} samples × 2`,
      trials: rc.trials === 1 ? "1 trial" : `${rc.trials} trials`,
    };
    const lazyRead: Record<Lane, [string, boolean]> = {
      spikes: [`read ${fmt(rc.spikes)} timestamps`, true],
      lfp: ["not read", false],
      hand: [`read ${fmt(rc.hand)} samples`, true],
      trials: ["not read", false],
    };
    const roA = inLast(P.readout) * outFirst(lazy);
    const lzA = inLast(lazy);
    for (const lane of LANES) {
      const fr = F[lane];
      const tk = LANE_TYPE_KEY[lane];
      // On phones the header line crosses the window: knock it out.
      if (!m.labelW && sl > 0.01) {
        const nw = textWidth(c, LANE_NAME[lane], { weight: 700 });
        const tw =
          P.types > 0.01
            ? textWidth(c, LANE_TYPE[lane].replace(" · ", " ")) + 7
            : 0;
        ctx.fillStyle = rgba(BOX);
        ctx.fillRect(fr.x - 1, fr.y - 4 - m.fs, nw + tw + 4, m.fs + 3);
        const rw = Math.max(
          roA > 0.01 ? textWidth(c, readouts[lane]) : 0,
          lzA > 0.01 ? textWidth(c, lazyRead[lane][0]) : 0,
        );
        if (rw)
          ctx.fillRect(fr.x + fr.w - rw - 3, fr.y - 4 - m.fs, rw + 4, m.fs + 3);
      }
      const [msg, read] = lazyRead[lane];
      laneLabel(
        c,
        fr,
        LANE_NAME[lane],
        {
          s: m.labelW ? LANE_TYPE[lane] : LANE_TYPE[lane].replace(" · ", " "),
          color: mix(TYPE_INK[tk], GHOST_LINE, 0.6 * lazy),
          a: P.types,
        },
        [
          { s: readouts[lane], color: INK, a: roA },
          {
            s: msg,
            color: read ? INK : MUTE,
            a: lzA * (read ? clamp01(P.loaded * 1.5) : 1),
          },
        ],
        headerA,
        m.labelW > 0,
      );
    }
  }

  /* ------------------------------ time axis ------------------------------- */

  const bandBottom = lanesBot + s * (gapU + bandH);
  const axisStrip = bandBottom + B.axis;
  const axisY = snap(c, lerp(axisFull, axisStrip, s)) + 0.5;
  {
    const aA = 1 - easeInOut(clamp01(w * 2.5));
    if (aA > 0.01) {
      const r = L.spikes;
      const axisInk = rgba(mix(INK, GHOST_LINE, 0.7 * lazy * headerA), aA);
      ctx.strokeStyle = axisInk;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      const endX = r.x + r.w + lerp(m.insetX - 4, 0, s);
      ctx.moveTo(r.x, axisY);
      ctx.lineTo(endX - 6 * (1 - s), axisY);
      ctx.stroke();
      if (s < 0.99) {
        ctx.globalAlpha = 1 - s;
        arrowHead(c, endX + 2, axisY, "right", axisInk, 8);
        ctx.globalAlpha = 1;
      }
      ctx.lineWidth = 1;
      ctx.beginPath();
      const minPx = compact ? 36 : 54;
      const steps = [0.5, 1, 2, 5, 10, 20];
      const step = steps.find((st) => (st / span) * r.w >= minPx) ?? 20;
      const first = Math.ceil(t0 / step) * step;
      const labels: [number, number][] = [];
      for (let t = first; t <= t0 + span + 1e-6; t += step) {
        const x = snap(c, tx(r, t)) + 0.5;
        ctx.moveTo(x, axisY);
        ctx.lineTo(x, axisY + 4);
        labels.push([x, ((Math.round(t) % DURATION) + DURATION) % DURATION]);
      }
      ctx.stroke();
      const ly = axisY + (compact ? 13 : 17);
      labels.forEach(([x, v], i) => {
        const last = i === labels.length - 1;
        const isEnd = Math.abs(x - (r.x + r.w)) < 2;
        const label = last
          ? `${v === 0 && t0 + span >= DURATION - 1e-6 ? DURATION : v} s`
          : `${v}`;
        text(
          c,
          label,
          x,
          ly,
          rgba(mix(MUTE, GHOST, 0.6 * lazy * headerA), aA),
          {
            size: m.fs - 0.5,
            align: isEnd
              ? "right"
              : i === 0 && Math.abs(x - r.x) < 2
                ? "left"
                : "center",
          },
        );
      });
      if (m.labelW && headerA > 0.01)
        text(c, "time", F.spikes.x + 14, axisY + 4, rgba(MUTE, aA * headerA), {
          sans: true,
          size: 13,
        });
    }
  }

  // Relative time in the slice, and the lazy tally, on a row below the axis.
  if (sl > 0.01 && headerA > 0.01) {
    const a = sl * headerA;
    const yr = axisY + (compact ? 26 : 34);
    const relA = a * P.readout * (1 - lazy);
    if (relA > 0.01) {
      text(c, "0 s", xa, yr, rgba(INK, relA), {
        size: m.fs - 0.5,
        weight: 700,
      });
      text(c, "2 s", xb, yr, rgba(INK, relA), {
        size: m.fs - 0.5,
        align: "right",
        weight: 700,
      });
      if (!compact)
        text(c, "timestamps in the slice", xb + 12, yr, rgba(MUTE, relA), {
          size: m.fs - 0.5,
        });
    }
  }
  {
    const tallyA = inLast(lazy) * clamp01(P.loaded) * headerA;
    if (tallyA > 0.01) {
      const msg = compact
        ? "read: 2 of 5 fields · 2 s of 60 s"
        : "read from disk: 2 of 5 fields, 2 s of 60 s";
      if (compact)
        text(
          c,
          msg,
          FL.box.x + FL.box.w - m.bp,
          axisY + 26,
          rgba(INK, tallyA),
          {
            align: "right",
          },
        );
      else
        text(c, msg, L.spikes.x + L.spikes.w, axisY + 34, rgba(INK, tallyA), {
          align: "right",
          weight: 700,
        });
    }
  }

  /* ------------------------------ splits (scene 4) ------------------------ */

  const heroRow = world.rows[heroIdx];
  const frame: Rect = {
    x: L.spikes.x,
    y: L.spikes.y,
    w: L.spikes.w,
    h: lanesBot - L.spikes.y,
  };
  if (P.splits > 0.01) {
    const sA = P.splits;
    clipRect(c, { x: frame.x - 2, y: 0, w: frame.w * sA + 4, h: H });
    drawSplits(
      c,
      heroRow,
      { ...frame, w: frame.w * (DURATION / span) },
      gapU,
      bandH,
      sA * lerp(1, wallDim * markA, w),
    );
    ctx.restore();
    const lA = sA * (1 - easeInOut(clamp01(w * 3)));
    if (lA > 0.01) {
      const y = bandBottom + B.labels;
      for (const sp of heroRow.splits) {
        const xm = frame.x + ((sp.start + sp.end) / 2 / DURATION) * frame.w;
        text(
          c,
          sp.name,
          xm,
          y,
          rgba(sp.name === "train" ? TYPE_INK.interval : MUTE, lA),
          { align: "center", size: m.fs - 0.5 },
        );
      }
    }
  }

  /* ------------------------------ the sampler (scenes 4 to 7) ------------- */

  {
    const a = clamp01((s - 0.6) / 0.4) * (compact ? 1 - clamp01(toB * 2.5) : 1);
    if (a > 0.01) {
      const sb = SL.sampler;
      drawBox(c, sb, {
        fill: rgba(FILL.irregular, a),
        stroke: rgba(INK, a),
        lw: 2,
        rx: compact ? 4 : 6,
      });
      text(
        c,
        "Sampler",
        sb.x + sb.w / 2,
        sb.y + sb.h / 2 + (compact ? 4 : 5.5),
        rgba(INK, a),
        {
          weight: 700,
          size: compact ? 12 : 16,
          align: "center",
        },
      );
      const x = sb.x + sb.w + (compact ? 9 : 14);
      const y = sb.y + sb.h / 2 + 4;
      text(c, "RandomFixedWindowSampler", x, y, rgba(INK, a), {
        size: compact ? 11 : 12.5,
      });
      if (!compact) {
        const nx =
          x + textWidth(c, "RandomFixedWindowSampler ", { size: 12.5 });
        const w1 = 1 - clamp01(w * 2.5);
        const w2 = easeInOut(clamp01((w - 0.5) * 2));
        if (w1 > 0.01)
          text(
            c,
            "window_length=1.0, train intervals",
            nx,
            y,
            rgba(MUTE, a * w1),
          );
        if (w2 > 0.01)
          text(
            c,
            "one sampler over every recording",
            nx,
            y,
            rgba(MUTE, a * w2),
          );
      }
      // Figure 2's link: the sampler hands DatasetIndex objects to the dataset.
      const la = a * easeInOut(clamp01((w - 0.6) / 0.4));
      if (la > 0.01) {
        const ax = snap(c, sb.x + (compact ? 18 : 26)) + 0.5;
        const y0 = sb.y + sb.h;
        const y1 = nestTop - 1;
        const col = rgba(INK, la);
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(ax, y0);
        ctx.lineTo(ax, y1 - 6);
        ctx.stroke();
        arrowHead(c, ax, y1, "down", col, 7);
        text(c, "DatasetIndex", ax + 9, (y0 + y1) / 2 + 4, rgba(MUTE, la), {
          size: 11,
        });
      }
    }
  }

  /* ------------------------------ scene 4: sampler + sliced view ---------- */

  if (P.sampler > 0.01) {
    drawRecSampler(
      c,
      world,
      P.sampler * (1 - w),
      s,
      time,
      frame,
      bandBottom,
      axisY,
      box,
      SL,
    );
  }

  /* ------------------------------ scene 5: the wall ----------------------- */

  if (w > 0.01) {
    const a = easeInOut(clamp01((w - 0.72) / 0.28));
    const labA = a * (1 - clamp01(toW * (compact ? 6 : 3))) * wallDim;
    if (labA > 0.01) {
      world.groups.forEach((g, gi) => {
        const p = wallA.labels[gi];
        const x = camX(p.x);
        const y = camY(p.y);
        const color = kindInk(g.kind);
        const size = m.fs - 0.5;
        text(c, g.id, x, y, rgba(INK, labA), { size, weight: 700 });
        const mod = g.modality.toLowerCase();
        const count = g.count
          ? p.inline && compact
            ? ` · ${fmt(g.count)}`
            : ` · ${fmt(g.count)} ${g.noun}`
          : "";
        const mx = p.inline
          ? x + textWidth(c, g.id, { size, weight: 700 }) + 9
          : x;
        const my = p.inline ? y : y + 15;
        text(c, mod, mx, my, rgba(color, labA), { size });
        if (count)
          text(
            c,
            count,
            mx + textWidth(c, mod, { size }),
            my,
            rgba(MUTE, labA),
            {
              size,
            },
          );
      });
    }
    // Mark the recording we followed.
    const oa = a * (1 - clamp01(toW * 3));
    if (oa > 0.01 && !compact) {
      text(
        c,
        "← recording.h5",
        R.x + R.w + 12,
        R.y + R.h / 2 + 4,
        rgba(MUTE, oa),
        {
          size: m.fs - 0.5,
        },
      );
    }
  }

  // Sampler over the whole wall: each window lights its contents.
  if (P.wallSampler > 0.01 && w > 0.01) {
    const a = P.wallSampler * easeInOut(w);
    const jNow = Math.floor(time * WALL_RATE);
    const n = world.wallWindows.length;
    for (let j = jNow - Math.ceil(WALL_LIFE * WALL_RATE); j <= jNow; j++) {
      const age = time - j / WALL_RATE;
      const wa = envelope(age, WALL_LIFE, 0.6) * a;
      if (wa <= 0.01) continue;
      const pick = world.wallWindows[((j % n) + n) % n];
      litWindow(
        c,
        world,
        pick.row,
        pick.start,
        pick.end,
        cam(wallRows[pick.row]),
        wa,
        strip,
        clamp01(1 - age / 0.3) * a,
      );
    }
  }

  /* ------------------------------ batch ----------------------------------- */

  if (P.batch > 0.001)
    drawBatch(c, world, P, wallRows, cam, strip, nestB, bracketH);

  /* ------------------------------ honesty note ---------------------------- */

  {
    // The data on the stage is generated.
    const noteA = compact
      ? outFirst(Math.max(lazy, clamp01((s - 0.6) / 0.4), w))
      : 1;
    if (noteA > 0.01) {
      text(
        c,
        "synthetic data",
        W - m.mx - (compact ? m.bp : 0),
        compact ? FL.box.y + m.titleY : H - 16,
        rgba(MUTE, noteA),
        { align: "right", size: m.fs - 0.5 },
      );
    }
  }
}

/** A sampled window on a wall row, in the slice window's style. */
function litWindow(
  c: Ctx,
  world: World,
  rowIdx: number,
  start: number,
  end: number,
  r: Rect,
  a: number,
  heroLanes: Record<Lane, Rect>,
  flash = 0,
) {
  const { ctx } = c;
  const row = world.rows[rowIdx];
  const xa = snap(c, r.x + (start / row.duration) * r.w);
  const xb = Math.max(xa + 4, snap(c, r.x + (end / row.duration) * r.w));
  const pad = Math.max(3, r.h * 0.42);
  const bx: Rect = {
    x: xa,
    y: snap(c, r.y - pad),
    w: xb - xa,
    h: Math.round(r.h + 2 * pad),
  };
  ctx.globalAlpha = a;
  // Clear the row behind it, then redraw its contents at full strength.
  ctx.fillStyle = rgba(kindFill(row.kind));
  ctx.fillRect(bx.x, bx.y, bx.w, bx.h);
  clipRect(c, bx);
  if (row.hero) {
    drawRecording(c, world, heroLanes, 0, DURATION, INK_MARKS);
  } else {
    drawWallRow(c, row, r, rgba(row.events ? INK : TRACE));
  }
  ctx.restore();
  ctx.globalAlpha = 1;
  windowBox(c, bx, a, 1, 0.55);
  // The moment of selection: a brief ring around the window.
  if (flash > 0.01) {
    ctx.strokeStyle = rgba(INK, flash);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx.x - 2.75, bx.y - 2.75, bx.w + 5.5, bx.h + 5.5);
  }
}

/** Scene 4: windows flicker on the strip; the newest one is the sliced view. */
function drawRecSampler(
  c: Ctx,
  world: World,
  a: number,
  s: number,
  time: number,
  frame: Rect,
  bandBottom: number,
  axisY: number,
  dataBox: Rect,
  SL: ReturnType<typeof sampLayout>,
) {
  const { ctx, m } = c;
  const { compact } = m;
  const n = world.recWindows.length;
  const jNow = Math.floor(time * REC_RATE);
  const win = (j: number) => world.recWindows[((j % n) + n) % n];
  const xOf = (t: number) => frame.x + (t / DURATION) * frame.w;
  const top = frame.y - 4;
  const bot = bandBottom + 4;

  for (let j = jNow - Math.ceil(REC_LIFE * REC_RATE); j <= jNow; j++) {
    const age = time - j / REC_RATE;
    const wa = envelope(age, REC_LIFE, 0.25) * a;
    if (wa <= 0.01) continue;
    const wv = win(j);
    const newest = j === jNow;
    windowBox(
      c,
      {
        x: xOf(wv.start),
        y: top,
        w: xOf(wv.end) - xOf(wv.start),
        h: bot - top,
      },
      wa * (newest ? 1 : 0.45),
      newest ? 1.4 : 1,
      newest ? 0.5 : 0.3,
    );
  }

  // The sliced view only shows once the strip has settled.
  a *= clamp01((s - 0.82) / 0.18);
  if (a <= 0.01) return;
  const box = SL.sliced;
  const wv = win(jNow);
  const xa = xOf(wv.start);
  const xb = xOf(wv.end);

  // The window's range, marked on the time axis...
  ctx.fillStyle = rgba(INK, a);
  ctx.fillRect(
    snap(c, xa),
    axisY - 1.5,
    Math.max(2, snap(c, xb) - snap(c, xa)),
    3,
  );
  // ...then a funnel from the Data box to the sliced view.
  const fy0 = dataBox.y + dataBox.h;
  const fy1 = box.y;
  ctx.fillStyle = rgba(INK, 0.05 * a);
  ctx.beginPath();
  ctx.moveTo(xa, fy0);
  ctx.lineTo(xb, fy0);
  ctx.lineTo(box.x + box.w - m.rx, fy1);
  ctx.lineTo(box.x + m.rx, fy1);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba(INK, 0.35 * a);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(xa, fy0);
  ctx.lineTo(box.x + m.rx, fy1);
  ctx.moveTo(xb, fy0);
  ctx.lineTo(box.x + box.w - m.rx, fy1);
  ctx.stroke();

  // The sliced view: a second Data box, like the right of Figure 1.
  drawBox(c, box, {
    fill: rgba(BOX, a),
    stroke: rgba(INK, a),
    lw: 2,
    rx: m.rx,
  });
  const short = m.H < 760;
  const titleH = compact ? 21 : short ? 40 : 46;
  boxTitle(
    c,
    box,
    "Data",
    [{ s: "sliced view", a: 1 }],
    a,
    compact ? 13 : 18,
    box.y + (compact ? 15 : short ? 27 : 30),
  );
  const axisH = compact ? 22 : short ? 30 : 34;
  const labelW = compact ? 0 : 132;
  const st = laneStack(
    {
      x: box.x + m.bp,
      y: box.y + titleH,
      w: box.w - 2 * m.bp,
      h: box.h - titleH - axisH - (compact ? 3 : 8),
    },
    m,
    SLICED_WEIGHT,
    {
      labelW,
      hh: compact ? 14 : 0,
      trialsH: compact ? 14 : 38,
      gap: compact ? 2 : short ? 6 : 7,
      minH: compact ? 10 : 38,
    },
  );

  // Crossfade between the previous and the newest window.
  const age = time - jNow / REC_RATE;
  const fresh = clamp01(age / 0.22);
  const rec = world.rec;
  const counts: Record<Lane, string> = {
    spikes: `${countEvents(rec.spikeTimes, wv.start, wv.end)} spikes`,
    lfp: `${countSamples(rec.lfpRate, rec.lfp[0].length, wv.start, wv.end)} samples × 3`,
    hand: `${countSamples(rec.handRate, rec.handVel[0].length, wv.start, wv.end)} samples × 2`,
    trials: (() => {
      const k = countIntervals(rec.trials, wv.start, wv.end);
      return k === 1 ? "1 trial" : `${k} trials`;
    })(),
  };
  for (const lane of LANES) {
    const fr = st.frames[lane];
    drawBox(c, fr, {
      fill: rgba(FILL[LANE_TYPE_KEY[lane]], a),
      stroke: rgba(INK, a),
      lw: 1.5,
      rx: Math.min(m.lrx, fr.h / 3),
    });
    laneLabel(
      c,
      fr,
      LANE_NAME[lane],
      { s: "", color: MUTE, a: 0 },
      [{ s: counts[lane], color: MUTE, a: 1 }],
      a,
      labelW > 0,
      13,
    );
  }
  const show = (j: number, alpha: number) => {
    if (alpha <= 0.01) return;
    const v = win(j);
    ctx.globalAlpha = alpha * a;
    drawRecording(c, world, st.data, v.start, v.end - v.start, INK_MARKS);
    ctx.globalAlpha = 1;
  };
  show(jNow - 1, 1 - fresh);
  show(jNow, fresh);

  // The DatasetIndex the sampler emitted, as a pill on the funnel.
  const idx = `DatasetIndex("${compact ? "c_20131003_…" : RECORDING_ID}", ${wv.start.toFixed(2)}, ${wv.end.toFixed(2)})`;
  const size = compact ? 11 : 12;
  const tw = textWidth(c, idx, { size });
  const ph = compact ? 19 : 24;
  const pill: Rect = {
    x: box.x + m.bp,
    y: Math.round((fy0 + fy1) / 2 - ph / 2),
    w: tw + (compact ? 16 : 22),
    h: ph,
  };
  drawBox(c, pill, {
    fill: rgba(WHITE, a),
    stroke: rgba(INK, a),
    lw: 1.2,
    rx: ph / 2,
  });
  text(
    c,
    idx,
    pill.x + pill.w / 2,
    pill.y + ph / 2 + size * 0.36,
    rgba(INK, a),
    {
      size,
      align: "center",
    },
  );

  // A relative time axis.
  const d0 = st.data.spikes;
  const yAx =
    snap(c, st.frames.trials.y + st.frames.trials.h + (compact ? 5 : 11)) + 0.5;
  ctx.strokeStyle = rgba(INK, a);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(d0.x, yAx);
  ctx.lineTo(d0.x + d0.w, yAx);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const f of [0, 0.25, 0.5, 0.75, 1]) {
    const x = snap(c, d0.x + f * d0.w) + (f === 1 ? -0.5 : 0.5);
    ctx.moveTo(x, yAx);
    ctx.lineTo(x, yAx + 4);
  }
  ctx.stroke();
  const ly = yAx + (compact ? 11 : 16);
  text(c, "0", d0.x, ly, rgba(MUTE, a), { size: m.fs - 0.5 });
  text(c, "1 s", d0.x + d0.w, ly, rgba(MUTE, a), {
    size: m.fs - 0.5,
    align: "right",
  });
}

function drawBatch(
  c: Ctx,
  world: World,
  P: SceneParams,
  wallRows: Rect[],
  cam: (r: Rect) => Rect,
  heroLanes: Record<Lane, Rect>,
  nestB: Rect,
  bracketH: number,
) {
  const { ctx, m } = c;
  const { W, H, compact } = m;
  const N = world.batch.length;
  const maxLen = world.batchMax;

  // The collate box: right of the wall (desktop) or below it (phone).
  const cb0 = compact ? m.mx : nestB.x + nestB.w + 40;
  const cb1 = W - m.mx;
  const x0 = cb0 + (compact ? 24 : 40); // first token column
  const xr = cb1 - (compact ? 10 : 16); // lengths column (right-aligned)
  const cw = Math.min(compact ? 11 : 17, Math.floor((xr - 30 - x0) / maxLen));
  const ch = compact ? 10 : 16;
  const gapR = compact ? 4 : 7;
  const gridW = maxLen * cw - 2;
  const rowsH = N * (ch + gapR) - gapR;

  const g = compact
    ? {
        title: 18,
        head: 17,
        chainGap: 18,
        chainHead: 6,
        chainH: 8,
        below: 8,
        arrow: 20,
        model: 24,
      }
    : {
        title: 30,
        head: 30,
        chainGap: 38,
        chainHead: 10,
        chainH: 14,
        below: 30,
        arrow: 42,
        model: 38,
      };
  const boxY = compact ? nestB.y + nestB.h + 22 : nestB.y;
  const headY = boxY + g.title + g.head;
  const y0 = headY + (compact ? 8 : 14);
  const chainHead = y0 + rowsH + g.chainGap;
  const chainY = chainHead + g.chainHead;
  // The box makes room for the chain when it comes in.
  const rowsEnd = y0 + rowsH + (compact ? 10 : 22);
  const box: Rect = {
    x: cb0,
    y: boxY,
    w: cb1 - cb0,
    h:
      lerp(
        rowsEnd,
        chainY + g.chainH + g.below,
        // On phones it starts at its final height (no empty stage below).
        compact ? 1 : easeInOut(clamp01(P.pad * 2.5)),
      ) - boxY,
  };
  const inA = easeInOut(clamp01((P.batch - 0.38) / 0.3));

  // The box, in Figure 2's collate pink.
  drawBox(c, box, {
    fill: rgba(FILL.interval, inA),
    stroke: rgba(INK, inA),
    lw: 2,
    rx: compact ? 8 : 12,
  });
  {
    const ty = box.y + (compact ? 14 : 22);
    const tx0 = box.x + (compact ? 8 : 16);
    const size = compact ? 11 : 12;
    text(c, "torch_brain.batching.", tx0, ty, rgba(INK, inA), { size });
    text(
      c,
      "collate",
      tx0 + textWidth(c, "torch_brain.batching.", { size }),
      ty,
      rgba(INK, inA),
      { size: compact ? 13 : 16, weight: 700 },
    );
  }

  // Header.
  const hA = clamp01((P.batch - 0.6) / 0.4);
  text(
    c,
    `first ${N} of 32 samples`,
    x0,
    headY,
    rgba(INK, hA * outFirst(P.pad)),
    {
      weight: 700,
    },
  );
  if (P.pad > 0.01) {
    const pA = inLast(P.pad);
    text(c, "pad", x0, headY, rgba(INK, pA), { weight: 700 });
    const pw = textWidth(c, "pad ", { weight: 700 });
    text(
      c,
      compact
        ? "→ [32, longest] + mask"
        : "→ one tensor [32, longest], plus a mask",
      x0 + pw,
      headY,
      rgba(MUTE, pA),
    );
  }
  text(c, "spikes", xr, headY, rgba(MUTE, hA), {
    align: "right",
    size: m.fs - 0.5,
  });

  const inX = box.x + box.w * 0.5;
  world.batch.forEach((smp, i) => {
    const t = clamp01((P.batch - i * 0.045) / 0.68);
    const tt = easeInOut(t);
    const row = world.rows[smp.row];
    const wr = cam(wallRows[smp.row]);
    const pad = Math.max(3, wr.h * 0.42);
    const src: Rect = {
      x: wr.x + (smp.start / row.duration) * wr.w,
      y: wr.y - pad,
      w: Math.max(4, ((smp.end - smp.start) / row.duration) * wr.w),
      h: wr.h + 2 * pad,
    };
    const dst: Rect = {
      x: x0,
      y: y0 + i * (ch + gapR),
      w: smp.length * cw - 2,
      h: ch,
    };
    const r = lerpRect(src, dst, tt);
    const lit = clamp01(P.batch * 8);

    // The window stays lit on the wall: this is where the sample came from.
    litWindow(c, world, smp.row, smp.start, smp.end, wr, lit, heroLanes);

    // Provenance: a thin connector from the window to the sample's row.
    // On phones they end at the collate box, so they wait for it.
    const cA = lit * clamp01(t * 4) * 0.42 * (compact ? inA : 1);
    if (cA > 0.01) {
      ctx.strokeStyle = rgba(INK, cA);
      ctx.lineWidth = 1;
      ctx.beginPath();
      if (compact) {
        // Down from the window into the top of the collate box, where an
        // arrowhead takes them all in.
        const sxp = src.x + src.w / 2;
        const syp = src.y + src.h;
        const ty = box.y - 9;
        ctx.moveTo(sxp, syp);
        ctx.bezierCurveTo(sxp, ty - 4, inX, syp + 6, inX, ty);
      } else {
        const sxp = src.x + src.w;
        const syp = src.y + src.h / 2;
        const dxp = r.x - 22;
        const dyp = r.y + r.h / 2;
        const mid = (sxp + dxp) / 2;
        ctx.moveTo(sxp, syp);
        ctx.bezierCurveTo(mid, syp, mid, dyp, dxp, dyp);
      }
      ctx.stroke();
    }

    // The sample: a window that splits into tokens as it lands.
    const split = clamp01((t - 0.75) / 0.25);
    const n = smp.length;
    if (split <= 0.001) {
      windowBox(c, r, lit, 1, 0.55);
    } else {
      const gap = 2;
      const cellW = (r.w + gap) / n - gap;
      const yy = snap(c, r.y);
      const hh = Math.round(r.h);
      // Fade the window out as the cells come in.
      windowBox(c, r, lit * (1 - split), 1, 0.55);
      ctx.globalAlpha = split * lit;
      for (let j = 0; j < n; j++) {
        const x = snap(c, r.x + j * (cellW + gap));
        const wv = Math.max(1, Math.round(cellW));
        ctx.fillStyle = rgba(TOKEN);
        ctx.fillRect(x, yy, wv, hh);
        ctx.strokeStyle = rgba(INK);
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, yy + 0.5, wv - 1, hh - 1);
      }
      ctx.globalAlpha = 1;
    }

    const la = clamp01((t - 0.8) / 0.2);
    if (la > 0.01) {
      const yb = dst.y + ch / 2 + m.fs * 0.35;
      text(c, `${i}`, x0 - (compact ? 6 : 10), yb, rgba(MUTE, la), {
        align: "right",
        size: m.fs - 0.5,
      });
      text(c, `${smp.length}`, xr, yb, rgba(MUTE, la), {
        align: "right",
        size: m.fs - 0.5,
      });
    }

    if (P.pad > 0.001) {
      for (let j = n; j < maxLen; j++) {
        const pa = clamp01(P.pad * 1.6 - ((j - n) / maxLen) * 0.6 - i * 0.03);
        if (pa <= 0.01) continue;
        const x = snap(c, x0 + j * cw);
        const cell = { x, y: snap(c, dst.y), w: cw - 2, h: ch };
        ctx.globalAlpha = pa;
        ctx.fillStyle = rgba(WHITE);
        ctx.fillRect(cell.x, cell.y, cell.w, cell.h);
        hatch(c, cell, rgba(PAD_LINE));
        ctx.strokeStyle = rgba(PAD_LINE);
        ctx.lineWidth = 1;
        ctx.strokeRect(cell.x + 0.5, cell.y + 0.5, cell.w - 1, cell.h - 1);
        ctx.globalAlpha = 1;
      }
    }
  });

  if (compact) {
    const ia = inA * 0.8;
    if (ia > 0.01) arrowHead(c, inX, box.y - 1, "down", rgba(INK, ia), 8);
  }

  // chain: the same tokens as one sequence, with a batch index.
  const total = world.batch.reduce((k, b) => k + b.length, 0);
  if (P.pad > 0.01) {
    const a = clamp01((P.pad - 0.25) / 0.75);
    text(c, "chain", x0, chainHead, rgba(INK, a), { weight: 700 });
    const cw2 = textWidth(c, "chain ", { weight: 700 });
    text(
      c,
      compact
        ? "→ one sequence + batch index"
        : "→ one sequence, plus a batch index",
      x0 + cw2,
      chainHead,
      rgba(MUTE, a),
    );
    const tw = gridW / total;
    let k = 0;
    world.batch.forEach((smp, i) => {
      const xs = snap(c, x0 + k * tw);
      const xe = snap(c, x0 + (k + smp.length) * tw);
      ctx.fillStyle = rgba(TOKEN, a);
      ctx.fillRect(xs, chainY, xe - xs - 1, g.chainH);
      ctx.strokeStyle = rgba(INK, a);
      ctx.lineWidth = 1;
      ctx.strokeRect(xs + 0.5, chainY + 0.5, xe - xs - 2, g.chainH - 1);
      if (tw >= 3) {
        ctx.fillStyle = rgba(INK, 0.35 * a);
        for (let j = 1; j < smp.length; j++) {
          ctx.fillRect(
            snap(c, x0 + (k + j) * tw),
            chainY + 3,
            1 / c.dpr,
            g.chainH - 6,
          );
        }
      }
      if (!compact) {
        text(c, `${i}`, xs + 1, chainY + g.chainH + 13, rgba(MUTE, a), {
          size: m.fs - 0.5,
        });
      }
      k += smp.length;
    });
  }

  // The model: an arrow with a solid head into PyTorch's gray box.
  let bottom = box.y + box.h;
  if (P.model > 0.01) {
    const a = P.model;
    const label = "Model";
    const size = compact ? 13 : 17;
    const bh = g.model;
    const bw = textWidth(c, label, { size, weight: 700 }) + (compact ? 34 : 64);
    const ax = snap(c, box.x + box.w / 2) + 0.5;
    const ay0 = box.y + box.h;
    const by = ay0 + g.arrow;
    const ay1 = lerp(ay0, by - 1, a);
    if (ay1 - ay0 > 9) {
      ctx.strokeStyle = rgba(INK, clamp01(a * 2));
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(ax, ay0);
      ctx.lineTo(ax, ay1 - 8);
      ctx.stroke();
      arrowHead(c, ax, ay1, "down", rgba(INK, clamp01(a * 2)), 9);
    }
    const ba = clamp01((a - 0.5) / 0.5);
    const mb: Rect = { x: ax - bw / 2, y: by, w: bw, h: bh };
    drawBox(c, mb, {
      fill: rgba(TORCH_FILL, ba),
      stroke: rgba(TORCH_LINE, ba),
      lw: 2,
      rx: compact ? 5 : 7,
    });
    text(c, label, ax, by + bh / 2 + size * 0.36, rgba(TORCH_TEXT, ba), {
      align: "center",
      size,
      weight: 700,
    });
    text(
      c,
      "any torch.nn.Module",
      mb.x + mb.w + (compact ? 10 : 16),
      by + bh / 2 + 4,
      rgba(TORCH_TEXT, ba),
      { size: m.fs - 0.5 },
    );
    bottom = by + bh;

    // The DataLoader bracket under everything, as at the bottom of Figure 2.
    const da = clamp01((a - 0.6) / 0.4);
    if (da > 0.01) {
      const bx0 = nestB.x + 2;
      const bx1 = box.x + box.w - 2;
      const yb =
        snap(c, Math.max(bottom, nestB.y + nestB.h) + (compact ? 8 : 16)) + 0.5;
      const col = rgba(FAINT, da);
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(bx0, yb - 7);
      ctx.lineTo(bx0, yb);
      ctx.lineTo(bx1, yb);
      ctx.lineTo(bx1, yb - 7);
      const mx = (bx0 + bx1) / 2;
      ctx.moveTo(mx, yb);
      ctx.lineTo(mx, yb + 5);
      ctx.stroke();
      const call = compact
        ? "DataLoader(dataset, sampler=sampler, collate_fn=collate)"
        : "torch.utils.data.DataLoader(dataset, sampler=sampler, collate_fn=collate)";
      text(c, call, mx, yb + (compact ? 17 : 21), rgba(MUTE, da), {
        align: "center",
        size: compact ? 11 : 12,
      });
    }
  }
  void bracketH;
  void H;
}
