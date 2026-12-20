// Draws one frame of the stage from the scene parameters. Layout is computed
// here too, from the stage size, so every element keeps its identity across
// scenes: positions and sizes are interpolated, nothing is swapped.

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
/* Colors and type                                                            */
/* -------------------------------------------------------------------------- */

type RGB = [number, number, number];
const hex = (h: string): RGB => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

export const PALETTE = {
  bg: "#0b0d10",
  ink: "#e6e8eb",
  ink2: "#9ba1a9",
  ink3: "#5c636c",
  amber: "#f2c14e", // IrregularTimeSeries
  blue: "#6cb0ea", // RegularTimeSeries
  coral: "#ef7470", // Interval
  green: "#7fcf91", // ArrayDict
};

const RGB_ = {
  bg: hex(PALETTE.bg),
  ink: hex(PALETTE.ink),
  ink2: hex(PALETTE.ink2),
  ink3: hex(PALETTE.ink3),
  amber: hex(PALETTE.amber),
  blue: hex(PALETTE.blue),
  coral: hex(PALETTE.coral),
  green: hex(PALETTE.green),
};

function rgba(c: RGB, a: number) {
  return `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${Math.max(0, Math.min(1, a))})`;
}
function mix(a: RGB, b: RGB, t: number): RGB {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}
const kindRGB = (k: Kind) => (k === "irregular" ? RGB_.amber : RGB_.blue);

const MONO = '"Geist Mono", ui-monospace, SFMono-Regular, Menlo, monospace';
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

/* -------------------------------------------------------------------------- */
/* Layout                                                                     */
/* -------------------------------------------------------------------------- */

interface Metrics {
  W: number;
  H: number;
  compact: boolean;
  fs: number;
  padL: number;
  padR: number;
  top: number;
  bottom: number;
  hh: number; // lane header height
  titleY: number;
}

function metrics(W: number, H: number): Metrics {
  const compact = W < 640;
  return {
    W,
    H,
    compact,
    fs: compact ? 11 : 11.5,
    padL: compact ? 24 : 52,
    padR: compact ? 14 : 48,
    top: compact ? 40 : 76,
    bottom: compact ? 30 : 76,
    hh: compact ? 14 : 22,
    titleY: compact ? 14 : 34,
  };
}

const LANES = ["spikes", "lfp", "hand", "trials"] as const;
type Lane = (typeof LANES)[number];
const LANE_WEIGHT: Record<Lane, number> = {
  spikes: 0.52,
  lfp: 0.22,
  hand: 0.19,
  trials: 0.05,
};
// Lanes inside the compressed strip, as fractions of its height.
const STRIP_FRAC: Record<Lane, [number, number]> = {
  spikes: [0, 0.56],
  lfp: [0.6, 0.79],
  hand: [0.82, 0.95],
  trials: [0.96, 1],
};

/** Lanes with a header line above each, filling `region`. */
function headedLanes(
  region: Rect,
  m: Metrics,
  axis: number,
  gap: number,
  weights: Record<Lane, number> = LANE_WEIGHT,
) {
  const body = region.h - axis - 4 * m.hh - 3 * gap;
  let y = region.y;
  const out = {} as Record<Lane, Rect>;
  for (const lane of LANES) {
    y += m.hh;
    const h = Math.max(4, body * weights[lane]);
    out[lane] = { x: region.x, y, w: region.w, h };
    y += h + gap;
  }
  return out;
}

function fullLanes(m: Metrics) {
  return headedLanes(
    {
      x: m.padL,
      y: m.top,
      w: m.W - m.padL - m.padR,
      h: m.H - m.top - m.bottom,
    },
    m,
    m.compact ? 14 : 22,
    m.compact ? 6 : 16,
  );
}

/** Scene 4: the recording as one strip near the top of the stage. */
function stripRect(m: Metrics): Rect {
  return {
    x: m.padL,
    y: m.compact ? 58 : 102,
    w: m.W - m.padL - m.padR,
    h: m.compact ? 62 : 176,
  };
}

function stripLanes(F: Rect): Record<Lane, Rect> {
  const out = {} as Record<Lane, Rect>;
  for (const lane of LANES) {
    const [a, b] = STRIP_FRAC[lane];
    out[lane] = { x: F.x, y: F.y + a * F.h, w: F.w, h: (b - a) * F.h };
  }
  return out;
}

/** Vertical offsets below the strip: split band, split labels, time axis. */
function belowStrip(m: Metrics) {
  const gap = m.compact ? 7 : 10; // strip -> band
  const band = m.compact ? 5 : 7;
  const labels = m.compact ? 13 : 19; // band bottom -> split label baseline
  const axis = m.compact ? 22 : 34; // band bottom -> axis line
  const axisLabels = m.compact ? 13 : 18; // axis line -> tick labels
  return { gap, band, labels, axis, axisLabels };
}

interface WallLayout {
  rows: Rect[];
  labels: { x: number; y: number; inline: boolean }[];
  bottom: number;
}

/**
 * The wall of recordings in `region`. With `labelW`, dataset names sit in a
 * column on the left; with `headerH`, above each group; with neither, none.
 */
function wallLayout(
  world: World,
  region: Rect,
  opts: {
    labelW: number;
    headerH: number;
    groupGap: number;
    maxPitch: number;
    alignTop?: boolean;
  },
): WallLayout {
  const nRows = world.rows.length;
  const nGroups = world.groups.length;
  const { labelW, headerH, groupGap } = opts;
  const avail = region.h - nGroups * headerH - (nGroups - 1) * groupGap;
  const pitch = Math.min(opts.maxPitch, avail / nRows);
  const rowH = Math.max(1.2, pitch * 0.64);
  const total = nGroups * headerH + (nGroups - 1) * groupGap + nRows * pitch;
  let y = region.y + (opts.alignTop ? 0 : Math.max(0, (region.h - total) / 2));
  const x0 = region.x + labelW;
  const w = region.w - labelW;
  const rows: Rect[] = new Array(nRows);
  const labels: WallLayout["labels"] = [];
  world.groups.forEach((g, gi) => {
    if (gi > 0) y += groupGap;
    if (headerH) labels.push({ x: region.x, y: y + headerH - 4, inline: true });
    else labels.push({ x: region.x, y: y + pitch * 0.5 + 4, inline: false });
    y += headerH;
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
  });
  return { rows, labels, bottom: y - (pitch - rowH) / 2 };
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

function text(
  c: Ctx,
  s: string,
  x: number,
  y: number,
  color: string,
  opts: { align?: CanvasTextAlign; size?: number; weight?: number } = {},
) {
  const { ctx } = c;
  ctx.font = `${opts.weight ?? 400} ${opts.size ?? c.m.fs}px ${MONO}`;
  ctx.textAlign = opts.align ?? "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

function textWidth(c: Ctx, s: string, size = c.m.fs, weight = 400) {
  c.ctx.font = `${weight} ${size}px ${MONO}`;
  return c.ctx.measureText(s).width;
}

function clipRect(c: Ctx, r: Rect) {
  c.ctx.save();
  c.ctx.beginPath();
  c.ctx.rect(r.x, r.y, r.w, r.h);
  c.ctx.clip();
}

/** Spike raster of the protagonist in rect r, for view [t0, t0 + span). */
function drawSpikes(
  c: Ctx,
  world: World,
  r: Rect,
  t0: number,
  span: number,
  color: string,
) {
  const { ctx } = c;
  const { spikeTimes, spikeUnits, numUnits } = world.rec;
  const rowH = r.h / numUnits;
  // A magnified view (a short span) gets bolder ticks, like a zoomed figure.
  const zoomed = span <= 2.5;
  const tickH =
    rowH > 2.5
      ? Math.max(1, rowH * (zoomed ? 0.84 : 0.7))
      : Math.max(0.6, rowH);
  const px = 1 / c.dpr;
  const tickW =
    rowH < 2.5 ? px * Math.max(1, Math.floor(c.dpr / 2)) : zoomed ? 1.5 : 1;
  ctx.fillStyle = color;
  const k = r.w / span;
  // In the close-up, each unit owns a whole-pixel row and its ticks fill it
  // (minus a pixel), so the raster reads as one even when sparse.
  const gridRow = zoomed && rowH >= 2;
  const zw = Math.max(1, Math.round(1.5 * c.dpr)) / c.dpr;
  if (gridRow) {
    // Faint bands on every other unit row: the grid the ticks sit on.
    const prev = ctx.fillStyle;
    ctx.fillStyle = rgba(RGB_.ink, 0.035);
    for (let u = 0; u < numUnits; u += 2) {
      const ya = Math.round(r.y + u * rowH);
      const yb = Math.round(r.y + (u + 1) * rowH);
      ctx.fillRect(Math.round(r.x), ya, Math.round(r.w), yb - ya);
    }
    ctx.fillStyle = prev;
  }
  for (const s of segments(t0, span)) {
    const i0 = lowerBound(spikeTimes, s.a);
    const i1 = lowerBound(spikeTimes, s.b);
    for (let i = i0; i < i1; i++) {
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
  color: string,
  amp: number,
  overlay = false,
) {
  const { ctx } = c;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.lineJoin = "round";
  const n = channels.length;
  const k = r.w / span;
  channels.forEach((x, ch) => {
    const bandH = overlay ? r.h : r.h / n;
    const cy = overlay ? r.y + r.h / 2 : r.y + bandH * (ch + 0.5);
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
  });
}

function drawTrials(
  c: Ctx,
  world: World,
  r: Rect,
  t0: number,
  span: number,
  fill: string,
) {
  const { ctx } = c;
  ctx.fillStyle = fill;
  const k = r.w / span;
  const h = Math.min(r.h, 8);
  for (const s of segments(t0, span)) {
    for (const iv of world.rec.trials) {
      if (iv.end <= s.a || iv.start >= s.b) continue;
      const a = Math.max(iv.start, s.a);
      const b = Math.min(iv.end, s.b);
      const x0 = snap(c, r.x + (s.v + a - s.a) * k);
      const x1 = snap(c, r.x + (s.v + b - s.a) * k);
      ctx.fillRect(x0, r.y + (r.h - h) / 2, Math.max(1, x1 - x0 - 1), h);
    }
  }
}

/** All lanes of the protagonist in one color scheme. */
function drawRecording(
  c: Ctx,
  world: World,
  L: Record<Lane, Rect>,
  t0: number,
  span: number,
  colors: Record<Lane, string>,
  only?: Set<Lane>,
) {
  const { rec } = world;
  const want = (l: Lane) => !only || only.has(l);
  if (want("spikes")) drawSpikes(c, world, L.spikes, t0, span, colors.spikes);
  if (want("lfp"))
    drawTraces(c, L.lfp, rec.lfp, rec.lfpRate, t0, span, colors.lfp, 0.42);
  if (want("hand"))
    drawTraces(
      c,
      L.hand,
      rec.handVel,
      rec.handRate,
      t0,
      span,
      colors.hand,
      0.42,
      true,
    );
  if (want("trials")) drawTrials(c, world, L.trials, t0, span, colors.trials);
}

const FULL_COLOR: Record<Lane, string> = {
  spikes: PALETTE.amber,
  lfp: PALETTE.blue,
  hand: PALETTE.blue,
  trials: rgba(RGB_.coral, 0.8),
};

/** One recording of another dataset, drawn small. */
function drawWallRow(c: Ctx, row: WallRow, r: Rect, color: string) {
  const { ctx, m } = c;
  if (r.y > m.H || r.y + r.h < 0 || r.x > m.W || r.x + r.w < 0) return;
  const k = r.w / row.duration;
  if (row.events) {
    ctx.fillStyle = color;
    const sub = r.h / row.events.length;
    const tickH = Math.max(0.6, sub * 0.78);
    const tw = r.h < 14 ? 1 / c.dpr : 1;
    const ta = Math.max(0, -r.x / k);
    const tb = Math.min(row.duration, (m.W - r.x) / k);
    row.events.forEach((ev, j) => {
      const y = r.y + j * sub + (sub - tickH) / 2;
      const i0 = lowerBound(ev, ta);
      const i1 = lowerBound(ev, tb);
      for (let i = i0; i < i1; i++) {
        ctx.fillRect(snap(c, r.x + ev[i] * k), y, tw, tickH);
      }
    });
  } else if (row.trace && row.rate) {
    const x = row.trace;
    const ia = Math.max(0, Math.floor((-r.x / k) * row.rate));
    const ib = Math.min(x.length - 1, Math.ceil(((m.W - r.x) / k) * row.rate));
    const step = Math.max(1, Math.floor((ib - ia) / Math.max(8, r.w)));
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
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
  const thin = h < 3;
  for (const s of row.splits) {
    const x0 = r.x + (s.start / row.duration) * r.w;
    const x1 = r.x + (s.end / row.duration) * r.w;
    if (s.name === "train") {
      ctx.fillStyle = rgba(RGB_.coral, (thin ? 0.42 : 0.62) * alpha);
      ctx.fillRect(x0, y, Math.max(0, x1 - x0 - 1), thin ? 1 / c.dpr : h);
    } else if (!thin) {
      ctx.strokeStyle = rgba(RGB_.coral, 0.45 * alpha);
      ctx.lineWidth = 1;
      ctx.strokeRect(
        snap(c, x0) + 0.5,
        snap(c, y) + 0.5,
        Math.max(0, x1 - x0 - 2),
        h - 1,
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

function arrowDown(c: Ctx, x: number, y0: number, y1: number, a: number) {
  const { ctx } = c;
  ctx.strokeStyle = rgba(RGB_.ink, 0.85 * a);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, y0);
  ctx.lineTo(x, y1);
  ctx.moveTo(x - 4, y1 - 5);
  ctx.lineTo(x, y1);
  ctx.lineTo(x + 4, y1 - 5);
  ctx.stroke();
}

/** "modality · 111 recordings" (short: "modality · 111"). */
function wallSubLabel(g: World["groups"][number], short: boolean) {
  const mod = g.modality.toLowerCase();
  if (!g.count) return mod;
  return short
    ? `${mod} · ${fmt(g.count)}`
    : `${mod} · ${fmt(g.count)} ${g.countNoun ?? "recordings"}`;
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
const LANE_RGB: Record<Lane, RGB> = {
  spikes: RGB_.amber,
  lfp: RGB_.blue,
  hand: RGB_.blue,
  trials: RGB_.coral,
};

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
  const heroIdx = world.groups[0].rows[0];

  /* ------------------------------ wall layouts ---------------------------- */

  const regionA: Rect = {
    x: m.padL,
    y: m.top,
    w: W - m.padL - m.padR,
    h: H - m.top - m.bottom + (compact ? 8 : 24),
  };
  const regionB: Rect = compact
    ? { x: m.padL, y: m.top - 6, w: W - m.padL - m.padR, h: H * 0.13 }
    : {
        x: m.padL,
        y: m.top,
        w: W * 0.36 - m.padL,
        h: H - m.top - m.bottom + 30,
      };
  // Dataset names get a column wide enough for the longest id; on narrow
  // stages they go above their groups instead.
  // Fit the longest line of any label: the id, or "modality · N noun".
  const idW = Math.max(
    ...world.groups.flatMap((g) => [
      textWidth(c, g.id, m.fs - 0.5),
      textWidth(c, wallSubLabel(g, false), m.fs - 0.5),
    ]),
  );
  const labelCol = !compact && regionA.w - (idW + 28) >= 420;
  const wallA = wallLayout(
    world,
    regionA,
    labelCol
      ? { labelW: idW + 28, headerH: 0, groupGap: 12, maxPitch: 19 }
      : {
          labelW: 0,
          headerH: compact ? 14 : 18,
          groupGap: compact ? 0 : 4,
          maxPitch: compact ? 9 : 14,
        },
  );
  const wallB = wallLayout(world, regionB, {
    labelW: 0,
    headerH: 0,
    groupGap: compact ? 1.5 : 8,
    maxPitch: compact ? 12 : 22,
    alignTop: true,
  });
  const wallRows = wallA.rows.map((r, i) => lerpRect(r, wallB.rows[i], toB));
  const RA = wallRows[heroIdx];

  // Camera: the protagonist's strip S pulls back to its slot RA on the wall.
  const S = stripRect(m);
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

  const full = fullLanes(m);
  const strip = stripLanes(R);
  const s = P.strip;
  const L = {} as Record<Lane, Rect>;
  for (const lane of LANES) L[lane] = lerpRect(full[lane], strip[lane], s);

  // Hero drift: wraps through the recording, settles at t0 = 0.
  let drift = (time * 0.28) % DURATION;
  if (drift > DURATION / 2) drift -= DURATION;
  const t0 = drift * P.alive;
  const span = P.span;
  const tx = (r: Rect, t: number) => r.x + ((t - t0) / span) * r.w;

  const headerA = 1 - clamp01(s * 1.7);
  const lazy = P.lazy;
  const baseAlpha = 1 - 0.8 * lazy;

  // Wall registers: pale marks, the hero's register, tinted by data type.
  const wallA_ = clamp01(w * 3);
  const wallDim = 1 - 0.55 * toB - 0.1 * P.pad;
  const paleSpikes = mix(RGB_.ink, RGB_.amber, 0.42);
  const paleTrace = mix(RGB_.ink, RGB_.blue, 0.42);

  // Base pass for the protagonist: pale, tinted as the types resolve, and
  // settling into the wall register as it becomes one row among many.
  // The hero is a colored figure from the first frame, calmer than the
  // slice; it settles into the wall's paler register as it joins the wall.
  const tint = lerp(0.72, 0.46, w);
  const recFade = lerp(1, 0.78, w) * lerp(1, wallDim, w);
  const base: Record<Lane, string> = {
    spikes: rgba(
      mix(RGB_.ink, RGB_.amber, tint),
      (0.74 - 0.1 * s) * baseAlpha * recFade,
    ),
    lfp: rgba(mix(RGB_.ink, RGB_.blue, tint), 0.6 * baseAlpha * recFade),
    hand: rgba(mix(RGB_.ink, RGB_.blue, tint), 0.74 * baseAlpha * recFade),
    trials: rgba(mix(RGB_.ink, RGB_.coral, tint), 0.5 * (1 - s) * baseAlpha),
  };

  // Units table: one row per unit, next to the raster.
  const unitsA = P.types * (1 - s) * (1 - 0.8 * lazy);
  if (unitsA > 0.01) {
    const r = L.spikes;
    const rowH = r.h / world.rec.numUnits;
    ctx.fillStyle = rgba(RGB_.green, 0.7 * unitsA);
    for (let u = 0; u < world.rec.numUnits; u++) {
      ctx.fillRect(
        r.x - (compact ? 10 : 14),
        snap(c, r.y + u * rowH + rowH * 0.15),
        compact ? 4 : 6,
        Math.max(1, rowH * 0.7),
      );
    }
  }

  // Lane outlines when the recording is "on disk".
  if (lazy > 0.01) {
    ctx.strokeStyle = rgba(RGB_.ink3, 0.9 * lazy * headerA);
    ctx.setLineDash([2, 3]);
    ctx.lineWidth = 1;
    for (const lane of LANES) {
      const r = L[lane];
      ctx.strokeRect(
        snap(c, r.x) - 3.5,
        snap(c, r.y) - 2.5,
        Math.round(r.w) + 6,
        Math.round(r.h) + 5,
      );
    }
    ctx.setLineDash([]);
  }

  // The other recordings on the wall (behind the protagonist).
  if (w > 0.001) {
    const sp = rgba(paleSpikes, 0.5 * wallA_ * wallDim);
    const tr = rgba(paleTrace, 0.55 * wallA_ * wallDim);
    world.rows.forEach((row, ri) => {
      if (row.hero) return;
      drawWallRow(c, row, cam(wallRows[ri]), row.events ? sp : tr);
    });
  }

  // The protagonist.
  drawRecording(c, world, L, t0, span, base);

  /* ------------------------------ slice (scenes 2, 3) --------------------- */

  const sl = P.slice;
  const winMid = (SLICE.start + SLICE.end) / 2;
  const winA = winMid - (winMid - SLICE.start) * sl;
  const winB = winMid + (SLICE.end - winMid) * sl;
  const lanesTop = L.spikes.y - (m.hh - 4) * headerA;
  const lanesBot = L.trials.y + L.trials.h;

  if (P.dim > 0.01) {
    ctx.fillStyle = rgba(RGB_.bg, 0.72 * P.dim);
    for (const lane of LANES) {
      const r = L[lane];
      const xa = tx(r, winA);
      const xb = tx(r, winB);
      ctx.fillRect(r.x - 2, r.y - 1, xa - r.x + 2, r.h + 2);
      ctx.fillRect(xb, r.y - 1, r.x + r.w - xb + 2, r.h + 2);
    }
  }

  const clipWindow = (a: number, b: number) => {
    const r = L.spikes;
    clipRect(c, {
      x: tx(r, a),
      y: lanesTop - 2,
      w: tx(r, b) - tx(r, a),
      h: lanesBot - lanesTop + 4,
    });
  };

  const inA = P.dim * (1 - lazy) * headerA;
  if (inA > 0.01 && sl > 0.01) {
    clipWindow(winA, winB);
    ctx.fillStyle = PALETTE.bg;
    ctx.globalAlpha = inA;
    for (const lane of LANES) {
      const r = L[lane];
      ctx.fillRect(r.x, r.y - 1, r.w, r.h + 2);
    }
    drawRecording(c, world, L, t0, span, FULL_COLOR);
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  if (lazy > 0.01 && P.loaded > 0.001) {
    const end = SLICE.start + (SLICE.end - SLICE.start) * P.loaded;
    clipWindow(SLICE.start, end);
    ctx.globalAlpha = lazy * headerA;
    const only = new Set<Lane>(["spikes", "hand"]);
    ctx.fillStyle = PALETTE.bg;
    for (const lane of only) {
      const r = L[lane];
      ctx.fillRect(r.x, r.y - 1, r.w, r.h + 2);
    }
    drawRecording(c, world, L, t0, span, FULL_COLOR, only);
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  if (sl > 0.01 && headerA > 0.01) {
    const a = sl * headerA;
    const xa = snap(c, tx(L.spikes, winA)) + 0.5;
    const xb = snap(c, tx(L.spikes, winB)) - 0.5;
    ctx.strokeStyle = rgba(RGB_.ink, 0.75 * a);
    ctx.setLineDash([3, 3]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(xa, lanesTop - 6);
    ctx.lineTo(xa, lanesBot + 6);
    ctx.moveTo(xb, lanesTop - 6);
    ctx.lineTo(xb, lanesBot + 6);
    ctx.stroke();
    ctx.setLineDash([]);
    text(
      c,
      "data.slice(4.0, 6.0)",
      xa,
      m.top - (compact ? 8 : 14),
      rgba(RGB_.ink, a),
      {
        weight: 500,
      },
    );
    const relA = a * P.readout * (1 - lazy);
    if (relA > 0.01) {
      const yr = lanesBot + (compact ? 36 : 52);
      text(c, "0 s", xa, yr, rgba(RGB_.amber, relA), { size: m.fs - 0.5 });
      text(c, "2 s", xb, yr, rgba(RGB_.amber, relA), {
        size: m.fs - 0.5,
        align: "right",
      });
    }
  }

  /* ------------------------------ lane headers ---------------------------- */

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
    for (const lane of LANES) {
      const r = L[lane];
      const y = r.y - (compact ? 4 : 7);
      // Knock out the slice window's dashed edges behind the header text.
      if (sl > 0.01) {
        const typeW = P.types > 0.01 ? textWidth(c, LANE_TYPE[lane]) + 10 : 0;
        const wL = textWidth(c, LANE_NAME[lane], m.fs, 500) + typeW + 4;
        ctx.fillStyle = PALETTE.bg;
        ctx.fillRect(r.x - 2, y - m.fs, wL, m.fs + 4);
      }
      text(c, LANE_NAME[lane], r.x, y, rgba(RGB_.ink, 0.92 * headerA), {
        weight: 500,
      });
      const tA = P.types * headerA;
      if (tA > 0.01) {
        const nx =
          r.x + textWidth(c, LANE_NAME[lane], m.fs, 500) + (compact ? 7 : 10);
        const typeText = compact
          ? LANE_TYPE[lane].replace(" · ", " ")
          : LANE_TYPE[lane];
        text(c, typeText, nx, y, rgba(LANE_RGB[lane], tA));
      }
      const xr = r.x + r.w;
      const roA = inLast(P.readout) * headerA * outFirst(lazy);
      if (roA > 0.01)
        text(c, readouts[lane], xr, y, rgba(RGB_.ink, roA), { align: "right" });
      const lzA = inLast(lazy) * headerA;
      if (lzA > 0.01) {
        const [msg, read] = lazyRead[lane];
        const show = read ? clamp01(P.loaded * 1.5) : 1;
        text(c, msg, xr, y, rgba(read ? RGB_.ink : RGB_.ink2, lzA * show), {
          align: "right",
        });
      }
    }
    const uA = P.types * headerA * outFirst(P.slice);
    if (uA > 0.01 && !compact) {
      const r = L.spikes;
      const y = r.y - 7;
      const xr = r.x + r.w;
      text(c, "ArrayDict", xr, y, rgba(RGB_.green, uA), { align: "right" });
      text(
        c,
        "units ",
        xr - textWidth(c, "ArrayDict"),
        y,
        rgba(RGB_.ink, 0.92 * uA),
        {
          align: "right",
          weight: 500,
        },
      );
    }
  }

  /* ------------------------------ title line ------------------------------ */

  {
    const y = m.titleY;
    const showName = (1 - clamp01(s * 2.5)) * (1 - w);
    if (showName > 0.01) {
      const name = "recording.h5";
      text(c, name, m.padL, y, rgba(RGB_.ink2, showName));
      const nameW = textWidth(c, name);
      const dA = P.types * outFirst(lazy) * showName;
      if (dA > 0.01)
        text(
          c,
          "→ one Data object",
          m.padL + nameW + 10,
          y,
          rgba(RGB_.ink2, dA),
        );
      if (lazy > 0.01) {
        text(
          c,
          "on disk",
          m.padL + nameW + 10,
          y,
          rgba(RGB_.ink2, inLast(lazy) * showName),
        );
        const msg = compact
          ? "2 of 5 fields · 2 s of 60 s"
          : "read: 2 of 5 fields, 2 s of 60 s";
        text(
          c,
          msg,
          W - m.padR,
          y,
          rgba(RGB_.ink, inLast(lazy) * clamp01(P.loaded) * showName),
          {
            align: "right",
          },
        );
      }
    }
    // Scene 4 title.
    const s4 = clamp01((s - 0.6) / 0.4) * (1 - clamp01(w * 2.5));
    if (s4 > 0.01) {
      text(c, "RandomFixedWindowSampler", m.padL, y, rgba(RGB_.ink, s4), {
        weight: 500,
      });
      if (!compact) {
        const nw = textWidth(c, "RandomFixedWindowSampler", m.fs, 500);
        text(
          c,
          "window_length=1.0, train intervals",
          m.padL + nw + 10,
          y,
          rgba(RGB_.ink2, s4),
        );
      }
    }
    // Wall title.
    if (w > 0.01) {
      const a = easeInOut(clamp01((w - 0.5) * 2));
      text(c, "NestedDataset", m.padL, y, rgba(RGB_.ink, a), { weight: 500 });
      const nw = textWidth(c, "NestedDataset", m.fs, 500);
      text(
        c,
        "one sampler over every recording",
        m.padL + nw + 10,
        y,
        rgba(RGB_.ink2, a),
      );
    }
    // Honesty note: the data on the stage is generated.
    const noteA = compact ? outFirst(Math.max(lazy, s4 * 1.0, w)) : 1;
    if (noteA > 0.01) {
      text(
        c,
        "synthetic data",
        W - m.padR,
        compact ? y : H - 18,
        rgba(RGB_.ink2, 0.85 * noteA),
        { align: "right", size: m.fs - 0.5 },
      );
    }
  }

  /* ------------------------------ time axis, splits ----------------------- */

  const B = belowStrip(m);
  const gapU = lerp(B.gap, 1.5, w);
  const bandH = glerp(B.band, 1.5, w);
  const bandBottom = lanesBot + s * (gapU + bandH);
  {
    const aA = (1 - easeInOut(clamp01(w * 2.5))) * (1 - 0.6 * lazy * headerA);
    if (aA > 0.01) {
      const r = L.spikes;
      const fullAxis = lanesBot + (compact ? 8 : 14);
      const y = snap(c, lerp(fullAxis, bandBottom + B.axis, s)) + 0.5;
      ctx.strokeStyle = rgba(RGB_.ink3, 0.9 * aA);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(r.x, y);
      ctx.lineTo(r.x + r.w, y);
      const minPx = compact ? 36 : 54;
      const steps = [0.5, 1, 2, 5, 10, 20];
      const step = steps.find((st) => (st / span) * r.w >= minPx) ?? 20;
      const first = Math.ceil(t0 / step) * step;
      const labels: [number, number][] = [];
      for (let t = first; t <= t0 + span + 1e-6; t += step) {
        const x = snap(c, tx(r, t)) + 0.5;
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 4);
        labels.push([x, ((Math.round(t) % DURATION) + DURATION) % DURATION]);
      }
      ctx.stroke();
      labels.forEach(([x, v], i) => {
        const last = i === labels.length - 1;
        const isEnd = Math.abs(x - (r.x + r.w)) < 2;
        const label = last
          ? `${v === 0 && t0 + span >= DURATION - 1e-6 ? DURATION : v} s`
          : `${v}`;
        text(c, label, x, y + (compact ? 13 : 18), rgba(RGB_.ink2, aA), {
          size: m.fs - 0.5,
          align: isEnd
            ? "right"
            : i === 0 && Math.abs(x - r.x) < 2
              ? "left"
              : "center",
        });
      });
    }
  }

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
      sA * lerp(1, wallDim, w),
    );
    ctx.restore();
    if (w > 0.001) {
      world.rows.forEach((row, ri) => {
        if (row.hero) return;
        const r = cam(wallRows[ri]);
        const k = r.h / R.h || 1;
        drawSplits(
          c,
          row,
          r,
          gapU * k,
          Math.max(1, bandH * k),
          wallA_ * wallDim,
        );
      });
    }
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
          rgba(sp.name === "train" ? RGB_.coral : RGB_.ink2, lA),
          {
            align: "center",
            size: m.fs - 0.5,
          },
        );
      }
    }
  }

  // Strip label.
  {
    const a = clamp01((s - 0.6) / 0.4) * (1 - easeInOut(clamp01(w * 2.5)));
    if (a > 0.01) {
      const label = compact
        ? RECORDING_ID.replace("_center_out_reaching", "_…")
        : RECORDING_ID;
      const y = L.spikes.y - (compact ? 7 : 11);
      text(c, label, L.spikes.x, y, rgba(RGB_.ink2, a));
      text(c, "60 s", L.spikes.x + L.spikes.w, y, rgba(RGB_.ink2, a), {
        align: "right",
      });
    }
  }

  /* ------------------------------ scene 4: sampler + magnified sample ----- */

  if (P.sampler > 0.01) {
    drawRecSampler(c, world, P.sampler * (1 - w), time, frame, bandBottom, B);
  }

  /* ------------------------------ scene 5: the wall ----------------------- */

  if (w > 0.01) {
    const a = easeInOut(clamp01((w - 0.72) / 0.28));
    const labA = a * (1 - toB) * wallDim;
    if (labA > 0.01) {
      world.groups.forEach((g, gi) => {
        const p = wallA.labels[gi];
        const x = camX(p.x);
        const y = camY(p.y);
        const color = kindRGB(g.kind);
        const size = m.fs - 0.5;
        text(c, g.id, x, y, rgba(RGB_.ink, 0.88 * labA), { size });
        const mod = g.modality.toLowerCase();
        const count = wallSubLabel(g, p.inline && compact).slice(mod.length);
        const mx = p.inline ? x + textWidth(c, g.id, size) + 9 : x;
        const my = p.inline ? y : y + 15;
        text(c, mod, mx, my, rgba(color, 0.9 * labA), { size });
        if (count)
          text(
            c,
            count,
            mx + textWidth(c, mod, size),
            my,
            rgba(RGB_.ink2, 0.9 * labA),
            {
              size,
            },
          );
      });
    }
    // Mark the recording we followed.
    const oa = a * (1 - toB);
    if (oa > 0.01) {
      ctx.strokeStyle = rgba(RGB_.ink, 0.5 * oa);
      ctx.lineWidth = 1;
      ctx.strokeRect(
        snap(c, R.x) - 3.5,
        snap(c, R.y) - 3.5,
        Math.round(R.w) + 6,
        Math.round(R.h + gapU + 1.5) + 6,
      );
      if (!compact) {
        text(
          c,
          "← recording.h5",
          R.x + R.w + 12,
          R.y + R.h / 2 + 4,
          rgba(RGB_.ink2, oa),
          {
            size: m.fs - 0.5,
          },
        );
      }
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
    drawBatch(c, world, P, wallRows, cam, strip, regionB, wallB.bottom);
}

/** A sampled window on a wall row, lit in its data type's color. */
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
  const xb = Math.max(xa + 3, snap(c, r.x + (end / row.duration) * r.w));
  const pad = Math.max(2.5, r.h * 0.42);
  const box: Rect = {
    x: xa,
    y: snap(c, r.y - pad),
    w: xb - xa,
    h: Math.round(r.h + 2 * pad),
  };
  const col = kindRGB(row.kind);
  ctx.globalAlpha = a;
  ctx.fillStyle = rgba(mix(RGB_.bg, col, 0.24), 1);
  ctx.fillRect(box.x, box.y, box.w, box.h);
  clipRect(c, box);
  if (row.hero) {
    drawRecording(c, world, heroLanes, 0, DURATION, FULL_COLOR);
  } else {
    drawWallRow(c, row, r, rgba(col, 1));
  }
  ctx.restore();
  ctx.strokeStyle = rgba(col, 1);
  ctx.lineWidth = 1;
  ctx.strokeRect(box.x + 0.5, box.y + 0.5, box.w - 1, box.h - 1);
  // The moment of selection: a brief bright ring around the window.
  if (flash > 0.01) {
    ctx.globalAlpha = 1;
    ctx.strokeStyle = rgba(RGB_.ink, 0.9 * flash);
    ctx.strokeRect(box.x - 2.5, box.y - 2.5, box.w + 5, box.h + 5);
  }
  ctx.globalAlpha = 1;
}

/** Scene 4: windows flicker on the strip; the newest one is magnified below. */
function drawRecSampler(
  c: Ctx,
  world: World,
  a: number,
  time: number,
  frame: Rect,
  bandBottom: number,
  B: ReturnType<typeof belowStrip>,
) {
  const { ctx, m } = c;
  const { compact } = m;
  const n = world.recWindows.length;
  const jNow = Math.floor(time * REC_RATE);
  const win = (j: number) => world.recWindows[((j % n) + n) % n];
  const xOf = (t: number) => frame.x + (t / DURATION) * frame.w;
  const top = frame.y - 3;
  const bot = bandBottom + 3;

  for (let j = jNow - Math.ceil(REC_LIFE * REC_RATE); j <= jNow; j++) {
    const age = time - j / REC_RATE;
    const wa = envelope(age, REC_LIFE, 0.25) * a;
    if (wa <= 0.01) continue;
    const wv = win(j);
    const xa = snap(c, xOf(wv.start));
    const xb = snap(c, xOf(wv.end));
    const newest = j === jNow;
    ctx.fillStyle = rgba(RGB_.ink, (newest ? 0.2 : 0.1) * wa);
    ctx.fillRect(xa, top, xb - xa, bot - top);
    ctx.strokeStyle = rgba(RGB_.ink, (newest ? 1 : 0.55) * wa);
    ctx.lineWidth = 1;
    ctx.strokeRect(xa + 0.5, top + 0.5, xb - xa - 1, bot - top - 1);
  }

  // The magnified sample.
  const axisLabels = bandBottom + B.axis + B.axisLabels;
  const idxY = axisLabels + (compact ? 22 : 44);
  const panel: Rect = {
    x: frame.x,
    y: idxY + (compact ? 6 : 12),
    w: frame.w,
    h: m.H - (idxY + (compact ? 6 : 12)) - (compact ? 6 : 40),
  };
  // Only once there is room for it (the strip is still compressing early in
  // the transition): fade in with the available height.
  const S0 = stripRect(m);
  const finalTop =
    S0.y + S0.h + B.gap + B.band + B.axis + B.axisLabels + (compact ? 28 : 56);
  const minH = 0.82 * (m.H - finalTop - (compact ? 6 : 40));
  if (panel.h < minH) return;
  a *= clamp01((panel.h - minH) / (0.18 * minH));
  const lanes = headedLanes(panel, m, compact ? 12 : 22, compact ? 3 : 10, {
    spikes: 0.66,
    lfp: 0.14,
    hand: 0.14,
    trials: 0.05,
  });

  // Crossfade between the previous and the newest window.
  const age = time - jNow / REC_RATE;
  const fresh = clamp01(age / 0.22);
  const show = (j: number, alpha: number) => {
    if (alpha <= 0.01) return;
    const wv = win(j);
    ctx.globalAlpha = alpha * a;
    drawRecording(c, world, lanes, wv.start, wv.end - wv.start, FULL_COLOR);
    ctx.globalAlpha = 1;
  };
  show(jNow - 1, 1 - fresh);
  show(jNow, fresh);

  const wv = win(jNow);
  const xa = xOf(wv.start);
  const xb = xOf(wv.end);

  // The window's range, marked on the time axis...
  const axY = snap(c, bandBottom + B.axis) - 0.5;
  ctx.fillStyle = rgba(RGB_.ink, 0.95 * a);
  ctx.fillRect(snap(c, xa), axY - 1, Math.max(2, snap(c, xb) - snap(c, xa)), 2);
  // ...then a funnel from below the axis labels to the close-up.
  const fy0 = axisLabels + (compact ? 6 : 10);
  const fy1 = idxY - (compact ? 13 : 19);
  if (fy1 - fy0 > 6) {
    ctx.fillStyle = rgba(RGB_.ink, 0.035 * a);
    ctx.beginPath();
    ctx.moveTo(xa, fy0);
    ctx.lineTo(xb, fy0);
    ctx.lineTo(panel.x + panel.w, fy1);
    ctx.lineTo(panel.x, fy1);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rgba(RGB_.ink, 0.28 * a);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(xa, fy0);
    ctx.lineTo(panel.x, fy1);
    ctx.moveTo(xb, fy0);
    ctx.lineTo(panel.x + panel.w, fy1);
    ctx.stroke();
  }

  // Panel frame, headers and a relative axis.
  const idx = `DatasetIndex("${compact ? "c_20131003_…" : RECORDING_ID}", ${wv.start.toFixed(2)}, ${wv.end.toFixed(2)})`;
  text(c, idx, panel.x, idxY, rgba(RGB_.ink, a), { weight: 500 });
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
    const r = lanes[lane];
    const y = r.y - (compact ? 4 : 7);
    text(c, LANE_NAME[lane], r.x, y, rgba(RGB_.ink, 0.92 * a), { weight: 500 });
    text(c, counts[lane], r.x + r.w, y, rgba(RGB_.ink2, a), { align: "right" });
  }
  const yAx =
    snap(c, lanes.trials.y + lanes.trials.h + (compact ? 5 : 10)) + 0.5;
  ctx.strokeStyle = rgba(RGB_.ink3, 0.9 * a);
  ctx.beginPath();
  ctx.moveTo(panel.x, yAx);
  ctx.lineTo(panel.x + panel.w, yAx);
  for (const f of [0, 0.25, 0.5, 0.75, 1]) {
    const x = snap(c, panel.x + f * panel.w) + (f === 1 ? -0.5 : 0.5);
    ctx.moveTo(x, yAx);
    ctx.lineTo(x, yAx + 4);
  }
  ctx.stroke();
  if (!compact || panel.h > 120) {
    text(c, "0 s", panel.x, yAx + (compact ? 12 : 17), rgba(RGB_.ink2, a), {
      size: m.fs - 0.5,
    });
    text(
      c,
      "1 s",
      panel.x + panel.w,
      yAx + (compact ? 12 : 17),
      rgba(RGB_.ink2, a),
      {
        size: m.fs - 0.5,
        align: "right",
      },
    );
  }
}

function drawBatch(
  c: Ctx,
  world: World,
  P: SceneParams,
  wallRows: Rect[],
  cam: (r: Rect) => Rect,
  heroLanes: Record<Lane, Rect>,
  regionB: Rect,
  wallBottom: number,
) {
  const { ctx, m } = c;
  const { W, H, compact } = m;
  const N = world.batch.length;
  const maxLen = world.batchMax;

  // Right column (desktop) or the stage below a slim band of the wall (phone).
  const x0 = compact ? m.padL + 12 : W * 0.46;
  const xr = compact ? W - m.padR - 20 : W - m.padR - 34; // lengths column
  const cw = Math.min(compact ? 12 : 18, Math.floor((xr - 14 - x0) / maxLen));
  const ch = compact ? 11 : 18;
  const gapR = compact ? 5 : 7;
  const gridW = maxLen * cw - 2;
  const rowsH = N * (ch + gapR) - gapR;

  // Batch, chain and model form one group; lay it out once (so nothing
  // moves between scenes 6 and 7), centered against the wall.
  const g = compact
    ? { head: 10, chainGap: 24, chainHead: 8, chainH: 8, arrow: 22, box: 24 }
    : { head: 16, chainGap: 46, chainHead: 12, chainH: 14, arrow: 44, box: 36 };
  const groupH =
    g.head + rowsH + g.chainGap + g.chainHead + g.chainH + 16 + g.arrow + g.box;
  const areaTop = compact ? regionB.y + regionB.h + 26 : regionB.y + 10;
  const areaBot = compact ? H - 6 : wallBottom;
  const headY = Math.max(areaTop, (areaTop + areaBot) / 2 - groupH / 2 + 10);
  const y0 = headY + g.head;

  // Header.
  const hA = clamp01((P.batch - 0.6) / 0.4);
  text(
    c,
    `first ${N} of 32 samples`,
    x0,
    headY,
    rgba(RGB_.ink, hA * outFirst(P.pad)),
    {
      weight: 500,
    },
  );
  if (P.pad > 0.01) {
    const pA = inLast(P.pad);
    text(c, "pad", x0, headY, rgba(RGB_.ink, pA), { weight: 500 });
    const pw = textWidth(c, "pad ", m.fs, 500);
    text(
      c,
      compact
        ? "→ [32, longest] + mask"
        : "→ one tensor [32, longest], plus a mask",
      x0 + pw,
      headY,
      rgba(RGB_.ink2, pA),
    );
  }
  text(c, "spikes", xr, headY, rgba(RGB_.ink2, hA), {
    align: "right",
    size: m.fs - 0.5,
  });

  world.batch.forEach((smp, i) => {
    const t = clamp01((P.batch - i * 0.045) / 0.68);
    const tt = easeInOut(t);
    const row = world.rows[smp.row];
    const wr = cam(wallRows[smp.row]);
    const pad = Math.max(2.5, wr.h * 0.42);
    const src: Rect = {
      x: wr.x + (smp.start / row.duration) * wr.w,
      y: wr.y - pad,
      w: Math.max(3, ((smp.end - smp.start) / row.duration) * wr.w),
      h: wr.h + 2 * pad,
    };
    const dst: Rect = {
      x: x0,
      y: y0 + i * (ch + gapR),
      w: smp.length * cw - 2,
      h: ch,
    };
    const r = lerpRect(src, dst, tt);
    const col = kindRGB(smp.kind);
    const lit = clamp01(P.batch * 8);

    // The window stays lit on the wall: this is where the sample came from.
    litWindow(c, world, smp.row, smp.start, smp.end, wr, lit, heroLanes);

    // Provenance: a thin connector from the window to the sample's row.
    const cA = lit * clamp01(t * 4) * 0.5;
    if (cA > 0.01) {
      ctx.strokeStyle = rgba(col, cA);
      ctx.lineWidth = 1;
      ctx.beginPath();
      if (compact) {
        // Down from the window, along a gutter left of the row numbers.
        const sxp = src.x + src.w / 2;
        const syp = src.y + src.h;
        const gx = 7 + i * 1.3;
        const gy = areaTop - 14;
        const dyp = r.y + r.h / 2;
        ctx.moveTo(sxp, syp);
        ctx.bezierCurveTo(sxp, gy, gx + 30, gy, gx, gy + 10);
        ctx.lineTo(gx, dyp - 4);
        ctx.quadraticCurveTo(gx, dyp, gx + 4, dyp);
        ctx.lineTo(Math.min(r.x - 16, x0 - 16), dyp);
      } else {
        const sxp = src.x + src.w;
        const syp = src.y + src.h / 2;
        const dxp = r.x - 18;
        const dyp = r.y + r.h / 2;
        const mid = (sxp + dxp) / 2;
        ctx.moveTo(sxp, syp);
        ctx.bezierCurveTo(mid, syp, mid, dyp, dxp, dyp);
      }
      ctx.stroke();
    }

    // The sample: a block that splits into tokens as it lands. Light fills
    // with crisp edges, in the register of the rasters.
    const split = clamp01((t - 0.75) / 0.25);
    const gap = 2 * split;
    const n = smp.length;
    const cellW = (r.w + gap) / n - gap;
    const fillA = lerp(0.5, 0.34, tt) * lit;
    const edgeA = lerp(0.6, 0.95, tt) * lit;
    ctx.lineWidth = 1;
    if (split <= 0.001) {
      ctx.fillStyle = rgba(col, fillA);
      ctx.fillRect(r.x, r.y, Math.max(1.5, r.w), r.h);
      ctx.strokeStyle = rgba(col, edgeA);
      ctx.strokeRect(r.x + 0.5, r.y + 0.5, Math.max(1, r.w - 1), r.h - 1);
    } else {
      const yy = snap(c, r.y);
      for (let j = 0; j < n; j++) {
        const x = snap(c, r.x + j * (cellW + gap));
        const wv = Math.max(1, Math.round(cellW));
        ctx.fillStyle = rgba(col, fillA);
        ctx.fillRect(x, yy, wv, Math.round(r.h));
        ctx.strokeStyle = rgba(col, edgeA * split);
        ctx.strokeRect(x + 0.5, yy + 0.5, wv - 1, Math.round(r.h) - 1);
      }
    }

    const la = clamp01((t - 0.8) / 0.2);
    if (la > 0.01) {
      const yb = dst.y + ch / 2 + m.fs * 0.35;
      text(c, `${i}`, x0 - (compact ? 6 : 10), yb, rgba(RGB_.ink2, la), {
        align: "right",
        size: m.fs - 0.5,
      });
      text(c, `${smp.length}`, xr, yb, rgba(RGB_.ink2, la), {
        align: "right",
        size: m.fs - 0.5,
      });
    }

    if (P.pad > 0.001) {
      for (let j = n; j < maxLen; j++) {
        const pa = clamp01(P.pad * 1.6 - ((j - n) / maxLen) * 0.6 - i * 0.03);
        if (pa <= 0.01) continue;
        const x = snap(c, x0 + j * cw) + 0.5;
        ctx.strokeStyle = rgba(RGB_.ink3, 0.95 * pa);
        ctx.lineWidth = 1;
        ctx.strokeRect(x, snap(c, dst.y) + 0.5, cw - 3, ch - 1);
      }
    }
  });

  // chain: the same tokens as one sequence, with a batch index.
  const total = world.batch.reduce((k, b) => k + b.length, 0);
  const chainHead = y0 + rowsH + g.chainGap;
  const chainY = chainHead + g.chainHead;
  if (P.pad > 0.01) {
    const a = clamp01((P.pad - 0.25) / 0.75);
    text(c, "chain", x0, chainHead, rgba(RGB_.ink, a * 0.95), { weight: 500 });
    const cw2 = textWidth(c, "chain ", m.fs, 500);
    text(
      c,
      "→ one sequence, plus a batch index",
      x0 + cw2,
      chainHead,
      rgba(RGB_.ink2, a),
    );
    const tw = gridW / total;
    let k = 0;
    world.batch.forEach((smp, i) => {
      const col = kindRGB(smp.kind);
      const xs = snap(c, x0 + k * tw);
      const xe = snap(c, x0 + (k + smp.length) * tw);
      // One segment per sample: light fill, crisp edge, token ticks inside.
      ctx.fillStyle = rgba(col, 0.34 * a);
      ctx.fillRect(xs, chainY, xe - xs - 1, g.chainH);
      ctx.strokeStyle = rgba(col, 0.9 * a);
      ctx.lineWidth = 1;
      ctx.strokeRect(xs + 0.5, chainY + 0.5, xe - xs - 2, g.chainH - 1);
      if (tw >= 3) {
        ctx.fillStyle = rgba(col, 0.5 * a);
        for (let j = 1; j < smp.length; j++) {
          ctx.fillRect(
            snap(c, x0 + (k + j) * tw),
            chainY + 2,
            1 / c.dpr,
            g.chainH - 4,
          );
        }
      }
      if (!compact) {
        text(c, `${i}`, xs + 1, chainY + g.chainH + 13, rgba(RGB_.ink2, a), {
          size: m.fs - 0.5,
        });
      }
      k += smp.length;
    });
  }

  // The model, a short arrow below the chain.
  if (P.model > 0.01) {
    const a = P.model;
    const label = "model(**batch)";
    const size = compact ? 11 : 14;
    const bh = g.box;
    const bw = textWidth(c, label, size, 500) + (compact ? 20 : 34);
    const ax = snap(c, x0 + gridW / 2) + 0.5;
    const ay0 = chainY + g.chainH + 16;
    const by = ay0 + g.arrow;
    const ay1 = lerp(ay0, by - 4, a);
    if (ay1 - ay0 > 6) arrowDown(c, ax, ay0, ay1, clamp01(a * 2));
    const ba = clamp01((a - 0.5) / 0.5);
    const bx = snap(c, ax - bw / 2) + 0.5;
    ctx.strokeStyle = rgba(RGB_.ink, 0.6 * ba);
    ctx.lineWidth = 1;
    ctx.strokeRect(bx, snap(c, by) + 0.5, Math.round(bw), bh);
    text(c, label, ax, by + bh / 2 + size * 0.36, rgba(RGB_.ink, ba), {
      align: "center",
      size,
      weight: 500,
    });
    if (!compact)
      text(
        c,
        "any torch.nn.Module",
        bx + bw + 14,
        by + bh / 2 + 4,
        rgba(RGB_.ink2, ba),
      );
  }
}
