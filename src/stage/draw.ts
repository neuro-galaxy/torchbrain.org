// Draws one frame of the stage from the scene parameters. Layout is computed
// here too, from the stage size, so every element keeps its identity across
// scenes: positions and sizes are interpolated, nothing is swapped.

import type { SceneParams } from "./scenes";
import { easeInOut } from "./scenes";
import {
  DURATION,
  RECORDING_ID,
  SLICE,
  type Kind,
  type World,
  type WallRow,
} from "./world";
import { lowerBound } from "../lib/synth";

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
  return `rgba(${c[0]},${c[1]},${c[2]},${Math.max(0, Math.min(1, a))})`;
}
function mix(a: RGB, b: RGB, t: number): RGB {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

const MONO = '"Geist Mono", ui-monospace, SFMono-Regular, Menlo, monospace';
const fmt = (n: number) => n.toLocaleString("en-US");
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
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
}

function metrics(W: number, H: number): Metrics {
  const compact = W < 640;
  return {
    W,
    H,
    compact,
    fs: compact ? 9.5 : 11,
    padL: compact ? 24 : 52,
    padR: compact ? 14 : 48,
    top: compact ? 40 : 76,
    bottom: compact ? 30 : 76,
    hh: compact ? 14 : 22,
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
  spikes: [0, 0.6],
  lfp: [0.64, 0.82],
  hand: [0.85, 0.97],
  trials: [0.97, 1],
};

function fullLanes(m: Metrics): Record<Lane, Rect> {
  const gap = m.compact ? 6 : 16;
  const axis = m.compact ? 14 : 22;
  const x = m.padL;
  const w = m.W - m.padL - m.padR;
  const body = m.H - m.top - m.bottom - axis - 4 * m.hh - 3 * gap;
  let y = m.top;
  const out = {} as Record<Lane, Rect>;
  for (const lane of LANES) {
    y += m.hh;
    const h = Math.max(6, body * LANE_WEIGHT[lane]);
    out[lane] = { x, y, w, h };
    y += h + gap;
  }
  return out;
}

function stripRect(m: Metrics): Rect {
  const h = m.compact ? 58 : 118;
  return {
    x: m.padL,
    y: m.H * (m.compact ? 0.22 : 0.25),
    w: m.W - m.padL - m.padR,
    h,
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

const MAX_DUR = 100;

interface WallLayout {
  rows: Rect[];
  labels: { x: number; y: number }[];
  labelAlpha: number;
}

function wallLayout(
  world: World,
  region: Rect,
  labels: boolean,
  m: Metrics,
): WallLayout {
  const nRows = world.rows.length;
  const nGroups = world.groups.length;
  const headerH = labels ? (m.compact ? 13 : 19) : 0;
  const groupGap = labels ? 0 : m.compact ? 2 : 4;
  const avail = region.h - nGroups * (headerH + groupGap);
  const pitch = Math.min(m.compact ? 8 : 14, avail / nRows);
  const rowH = Math.max(1.5, pitch * 0.58);
  const total = nGroups * (headerH + groupGap) + nRows * pitch;
  let y = region.y + Math.max(0, (region.h - total) / 2);
  const rows: Rect[] = new Array(nRows);
  const labelPos: { x: number; y: number }[] = [];
  for (const g of world.groups) {
    labelPos.push({ x: region.x, y: y + headerH - (m.compact ? 4 : 6) });
    y += headerH + groupGap;
    for (const ri of g.rows) {
      const row = world.rows[ri];
      rows[ri] = {
        x: region.x,
        y: y + (pitch - rowH) / 2,
        w: (row.duration / MAX_DUR) * region.w,
        h: rowH,
      };
      y += pitch;
    }
  }
  return { rows, labels: labelPos, labelAlpha: labels ? 1 : 0 };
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
  const tickH = rowH > 2.5 ? Math.max(1, rowH * 0.7) : Math.max(0.6, rowH);
  const px = 1 / c.dpr;
  const tickW = rowH < 2.5 ? px * Math.max(1, Math.floor(c.dpr / 2)) : 1;
  ctx.fillStyle = color;
  for (const s of segments(t0, span)) {
    const i0 = lowerBound(spikeTimes, s.a);
    const i1 = lowerBound(spikeTimes, s.b);
    const k = r.w / span;
    for (let i = i0; i < i1; i++) {
      const x = snap(c, r.x + (s.v + spikeTimes[i] - s.a) * k);
      const y = snap(c, r.y + spikeUnits[i] * rowH + (rowH - tickH) / 2);
      ctx.fillRect(x, y, tickW, tickH);
    }
  }
}

/** Regular signals (one band per channel) in rect r. */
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
  for (const s of segments(t0, span)) {
    for (const iv of world.rec.trials) {
      if (iv.end <= s.a || iv.start >= s.b) continue;
      const a = Math.max(iv.start, s.a);
      const b = Math.min(iv.end, s.b);
      const x0 = snap(c, r.x + (s.v + a - s.a) * k);
      const x1 = snap(c, r.x + (s.v + b - s.a) * k);
      const h = Math.min(r.h, 8);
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

function drawWallRow(c: Ctx, row: WallRow, r: Rect, alpha: number) {
  const { ctx, m } = c;
  if (r.y > m.H || r.y + r.h < 0 || r.x > m.W || r.x + r.w < 0) return;
  if (row.events) {
    ctx.fillStyle = rgba(RGB_.amber, 0.6 * alpha);
    const sub = r.h / row.events.length;
    const tickH = Math.max(0.6, sub * 0.75);
    const k = r.w / row.duration;
    const tw = r.h < 12 ? 1 / c.dpr : 1;
    // Visible time range only.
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
    const k = r.w / row.duration;
    const ia = Math.max(0, Math.floor((-r.x / k) * row.rate));
    const ib = Math.min(x.length - 1, Math.ceil(((m.W - r.x) / k) * row.rate));
    const step = Math.max(1, Math.floor((ib - ia) / Math.max(8, r.w)));
    ctx.strokeStyle = rgba(RGB_.blue, 0.8 * alpha);
    ctx.lineWidth = 1;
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
  for (const s of row.splits) {
    const x0 = r.x + (s.start / row.duration) * r.w;
    const x1 = r.x + (s.end / row.duration) * r.w;
    if (s.name === "train") {
      ctx.fillStyle = rgba(RGB_.coral, (h >= 3 ? 0.62 : 0.5) * alpha);
      ctx.fillRect(x0, y, Math.max(0, x1 - x0 - 1), h >= 3 ? h : 1 / c.dpr);
    } else if (h >= 3) {
      ctx.strokeStyle = rgba(RGB_.coral, 0.45 * alpha);
      ctx.lineWidth = 1;
      ctx.strokeRect(
        snap(c, x0) + 0.5,
        snap(c, y) + 0.5,
        Math.max(0, x1 - x0 - 2),
        h - 1,
      );
    } else {
      ctx.fillStyle = rgba(RGB_.ink3, 0.6 * alpha);
      ctx.fillRect(x0, y, Math.max(0, x1 - x0 - 1), 1 / c.dpr);
    }
  }
}

function windowAlpha(age: number, life: number) {
  if (age < 0 || age > life) return 0;
  const fadeIn = 0.12;
  const fadeOut = life * 0.55;
  if (age < fadeIn) return age / fadeIn;
  if (age > life - fadeOut) return (life - age) / fadeOut;
  return 1;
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

  /* ------------------------------ camera ---------------------------------- */

  const regionA: Rect = {
    x: m.padL,
    y: m.top,
    w: W - m.padL - m.padR,
    h: H - m.top - m.bottom,
  };
  const regionB: Rect = compact
    ? { x: m.padL, y: m.top, w: W - m.padL - m.padR, h: H * 0.27 }
    : { x: m.padL, y: m.top, w: W * 0.37 - m.padL, h: H - m.top - m.bottom };
  const wallA = wallLayout(world, regionA, true, m);
  const wallB = wallLayout(world, regionB, !compact, m);
  const toB = P.batch;
  const heroIdx = world.groups[0].rows[0];

  // Wall rows in scene-5/6 coordinates.
  const wallRows = wallA.rows.map((r, i) => lerpRect(r, wallB.rows[i], toB));
  const RA = wallRows[heroIdx];

  // Camera: the protagonist's strip S zooms out to its slot RA on the wall.
  const S = stripRect(m);
  const w = P.wall;
  const R: Rect = {
    x: lerp(S.x, RA.x, w),
    w: glerp(S.w, RA.w, w),
    y: 0,
    h: glerp(S.h, RA.h, w),
  };
  R.y = lerp(S.y + S.h / 2, RA.y + RA.h / 2, w) - R.h / 2;
  const sx = R.w / RA.w;
  const sy = R.h / RA.h;
  const cam = (r: Rect): Rect => ({
    x: R.x + (r.x - RA.x) * sx,
    y:
      R.y + R.h / 2 + (r.y + r.h / 2 - (RA.y + RA.h / 2)) * sy - (r.h * sy) / 2,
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

  const headerA = 1 - clamp01(s * 1.7);
  const lazy = P.lazy;
  const baseAlpha = 1 - 0.86 * lazy;

  // Base pass: pale marks, tinted by type as the types resolve.
  const tint = 0.38 * P.types + 0.55 * s;
  const base: Record<Lane, string> = {
    spikes: rgba(mix(RGB_.ink, RGB_.amber, tint), (0.62 - 0.1 * s) * baseAlpha),
    lfp: rgba(mix(RGB_.ink, RGB_.blue, tint), 0.5 * baseAlpha),
    hand: rgba(mix(RGB_.ink, RGB_.blue, tint), 0.62 * baseAlpha),
    trials: rgba(mix(RGB_.ink, RGB_.coral, tint), 0.3 * (1 - s) * baseAlpha),
  };
  const colored: Record<Lane, string> = {
    spikes: PALETTE.amber,
    lfp: PALETTE.blue,
    hand: PALETTE.blue,
    trials: rgba(RGB_.coral, 0.75),
  };

  const recAlpha = 1; // the protagonist never fades: it becomes a wall row
  ctx.globalAlpha = recAlpha;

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

  // Others rows on the wall behind (drawn first, below the protagonist).
  const wallA_ = easeInOut(clamp01(w * 1.15));
  const wallDim = 1 - 0.62 * P.batch - 0.12 * P.pad;
  if (w > 0.001) {
    world.rows.forEach((row, ri) => {
      if (row.hero) return;
      const r = cam(wallRows[ri]);
      drawWallRow(c, row, r, wallA_ * wallDim);
    });
  }

  // The protagonist.
  ctx.globalAlpha = w > 0 ? lerp(1, wallDim, w) : 1;
  drawRecording(c, world, L, t0, span, base);
  ctx.globalAlpha = 1;

  // Slice window.
  const sl = P.slice;
  const winMid = (SLICE.start + SLICE.end) / 2;
  const winA = winMid - (winMid - SLICE.start) * sl;
  const winB = winMid + (SLICE.end - winMid) * sl;
  const tx = (r: Rect, t: number) => r.x + ((t - t0) / span) * r.w;
  const lanesTop = L.spikes.y - (m.hh - 4) * headerA;
  const lanesBot = L.trials.y + L.trials.h;

  if (P.dim > 0.01) {
    // Dim lane bodies outside the window.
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
    ctx.save();
    ctx.beginPath();
    ctx.rect(
      tx(r, a),
      lanesTop - 2,
      tx(r, b) - tx(r, a),
      lanesBot - lanesTop + 4,
    );
    ctx.clip();
  };

  // Inside the window: full color.
  const inA = P.dim * (1 - lazy) * headerA;
  if (inA > 0.01 && sl > 0.01) {
    clipWindow(winA, winB);
    ctx.fillStyle = PALETTE.bg;
    ctx.globalAlpha = inA;
    for (const lane of LANES) {
      const r = L[lane];
      ctx.fillRect(r.x, r.y - 1, r.w, r.h + 2);
    }
    drawRecording(c, world, L, t0, span, colored);
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  // Lazy loading: only the touched fields, only in the window, fill in.
  if (lazy > 0.01 && P.loaded > 0.001) {
    const end = SLICE.start + (SLICE.end - SLICE.start) * P.loaded;
    clipWindow(SLICE.start, end);
    ctx.globalAlpha = lazy * headerA;
    const only = new Set<Lane>(["spikes", "hand"]);
    for (const lane of only) {
      const r = L[lane];
      ctx.fillStyle = PALETTE.bg;
      ctx.fillRect(r.x, r.y - 1, r.w, r.h + 2);
    }
    drawRecording(c, world, L, t0, span, colored, only);
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  // Window edges and label.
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
    const label = "data.slice(4.0, 6.0)";
    text(c, label, xa, m.top - (compact ? 8 : 14), rgba(RGB_.ink, a), {
      weight: 500,
    });
    // Relative timestamps inside the slice.
    const yAx = lanesBot + (compact ? 12 : 18);
    const relA = a * P.readout * (1 - lazy);
    if (relA > 0.01) {
      const yr = yAx + (compact ? 24 : 34);
      text(c, "0 s", xa, yr, rgba(RGB_.amber, relA), { size: m.fs - 0.5 });
      text(c, "2 s", xb, yr, rgba(RGB_.amber, relA), {
        size: m.fs - 1,
        align: "right",
      });
    }
  }

  // Lane headers: name, type, and per-field readouts.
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
      const roA = P.readout * headerA * (1 - lazy);
      if (roA > 0.01)
        text(c, readouts[lane], xr, y, rgba(RGB_.ink, roA), { align: "right" });
      const lzA = lazy * headerA;
      if (lzA > 0.01) {
        const [msg, read] = lazyRead[lane];
        const show = read ? clamp01(P.loaded * 1.5) : 1;
        text(c, msg, xr, y, rgba(read ? RGB_.ink : RGB_.ink3, lzA * show), {
          align: "right",
        });
      }
    }
    // Units label, once types resolve.
    const uA = P.types * headerA * (1 - P.readout) * (1 - lazy);
    if (uA > 0.01 && !compact) {
      const r = L.spikes;
      const y = r.y - 7;
      const xr = r.x + r.w;
      const t2 = "ArrayDict";
      text(c, t2, xr, y, rgba(RGB_.green, uA), { align: "right" });
      text(c, "units ", xr - textWidth(c, t2), y, rgba(RGB_.ink, 0.92 * uA), {
        align: "right",
        weight: 500,
      });
    }
  }

  // Title line.
  {
    const y = compact ? 14 : 34;
    const a0 = (1 - w) * (1 - s * 0.0);
    if (a0 > 0.01) {
      const name = "recording.h5";
      const showName = 1 - s;
      if (showName > 0.01) {
        text(c, name, m.padL, y, rgba(RGB_.ink2, showName * a0));
        const nameW = textWidth(c, name);
        const dA = P.types * (1 - lazy) * showName;
        if (dA > 0.01) {
          text(
            c,
            "→ one Data object",
            m.padL + nameW + 10,
            y,
            rgba(RGB_.ink2, dA),
          );
        }
        if (lazy > 0.01) {
          text(
            c,
            "on disk",
            m.padL + nameW + 10,
            y,
            rgba(RGB_.ink3, lazy * showName),
          );
          const done = clamp01(P.loaded);
          const msg = compact
            ? `2 of 5 fields · 2 s of 60 s`
            : `read: 2 of 5 fields, 2 s of 60 s`;
          text(c, msg, W - m.padR, y, rgba(RGB_.ink, lazy * done * showName), {
            align: "right",
          });
        }
      }
    }
    // Wall title.
    if (w > 0.01) {
      const a = easeInOut(clamp01((w - 0.5) * 2));
      text(c, "NestedDataset", m.padL, y, rgba(RGB_.ink, a), { weight: 500 });
      const nw = textWidth(c, "NestedDataset", m.fs, 500);
      text(
        c,
        `${world.groups.length} datasets, one sampler`,
        m.padL + nw + 10,
        y,
        rgba(RGB_.ink2, a),
      );
    }
  }

  // Time axis.
  {
    const aA = (1 - easeInOut(clamp01(w * 2.5))) * (1 - 0.6 * lazy * headerA);
    if (aA > 0.01) {
      const r = L.spikes;
      const bandBottom =
        L.trials.y +
        L.trials.h +
        s * ((compact ? 8 : 10) + (compact ? 5 : 7) + (compact ? 14 : 20));
      const y = snap(c, bandBottom + (compact ? 8 : 14)) + 0.5;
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
        text(c, label, x, y + (compact ? 14 : 18), rgba(RGB_.ink2, aA), {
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

  // Splits under the strip / under every wall row.
  const gapU = lerp(compact ? 8 : 10, 1.5, w);
  const bandH = glerp(compact ? 5 : 7, 1.5, w);
  if (P.splits > 0.01) {
    const sA = P.splits;
    // The protagonist: its rect is R, with the same lane frame.
    const heroRow = world.rows[heroIdx];
    const frame: Rect = {
      x: L.spikes.x,
      y: L.spikes.y,
      w: L.spikes.w,
      h: L.trials.y + L.trials.h - L.spikes.y,
    };
    // Grow from the left edge while the band appears.
    ctx.save();
    ctx.beginPath();
    ctx.rect(frame.x - 2, 0, frame.w * sA + 4, H);
    ctx.clip();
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
        drawSplits(
          c,
          row,
          r,
          gapU * (r.h / R.h || 1),
          Math.max(1, bandH * (r.h / R.h || 1)),
          wallA_ * wallDim * 0.6,
        );
      });
    }
    // Labels.
    const lA = sA * (1 - easeInOut(clamp01(w * 3)));
    if (lA > 0.01) {
      const y = frame.y + frame.h + gapU + bandH + (compact ? 6 : 8);
      for (const sp of heroRow.splits) {
        const xm = frame.x + ((sp.start + sp.end) / 2 / DURATION) * frame.w;
        text(
          c,
          sp.name,
          xm,
          y + (compact ? 6 : 8),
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
    const a = clamp01((s - 0.55) / 0.45) * (1 - easeInOut(clamp01(w * 2.5)));
    if (a > 0.01) {
      const label = compact
        ? RECORDING_ID.replace("_center_out_reaching", "_…")
        : RECORDING_ID;
      text(
        c,
        label,
        L.spikes.x,
        L.spikes.y - (compact ? 8 : 12),
        rgba(RGB_.ink2, a),
      );
      text(
        c,
        "60 s",
        L.spikes.x + L.spikes.w,
        L.spikes.y - (compact ? 8 : 12),
        rgba(RGB_.ink3, a),
        { align: "right" },
      );
    }
  }

  // Sampler windows on the protagonist, and the indices they emit.
  if (P.sampler > 0.01) {
    const a = P.sampler * (1 - w);
    const rate = 2.4;
    const life = 2.2;
    const jNow = Math.floor(time * rate);
    const n = world.recWindows.length;
    const top = L.spikes.y - 3;
    const bot = L.trials.y + L.trials.h + gapU + bandH + 3;
    const fresh: { j: number; age: number }[] = [];
    for (let j = jNow - Math.ceil(life * rate); j <= jNow; j++) {
      const age = time - j / rate;
      const wa = windowAlpha(age, life);
      if (wa <= 0) continue;
      fresh.push({ j, age });
      const win = world.recWindows[((j % n) + n) % n];
      const xa = snap(c, tx(L.spikes, win.start));
      const xb = snap(c, tx(L.spikes, win.end));
      ctx.fillStyle = rgba(RGB_.ink, 0.16 * wa * a);
      ctx.fillRect(xa, top, xb - xa, bot - top);
      ctx.strokeStyle = rgba(RGB_.ink, 0.95 * wa * a);
      ctx.lineWidth = 1;
      ctx.strokeRect(xa + 0.5, top + 0.5, xb - xa - 1, bot - top - 1);
    }
    // DatasetIndex readout, newest first.
    const y0 = bot + (compact ? 70 : 108);
    const lh = compact ? 14 : 19;
    const id = compact ? "c_20131003_…" : RECORDING_ID;
    const rows = compact ? 3 : 4;
    fresh
      .sort((p, q) => p.age - q.age)
      .slice(0, rows)
      .forEach(({ j, age }, k) => {
        const win = world.recWindows[((j % n) + n) % n];
        const wa = windowAlpha(age, life + 0.8);
        const str = `DatasetIndex("${id}", ${win.start.toFixed(2)}, ${win.end.toFixed(2)})`;
        text(
          c,
          str,
          m.padL,
          y0 + k * lh,
          rgba(k === 0 ? RGB_.ink : RGB_.ink2, a * wa * (1 - k * 0.18)),
          {
            size: m.fs - (compact ? 0.5 : 0),
          },
        );
      });
    text(c, "sampler yields", m.padL, y0 - lh - 2, rgba(RGB_.ink3, a));
  }

  // Wall: group labels and the protagonist's outline.
  if (w > 0.01) {
    const a = easeInOut(clamp01((w - 0.35) / 0.65));
    const labA = a * lerp(wallA.labelAlpha, wallB.labelAlpha, toB) * wallDim;
    if (labA > 0.01) {
      world.groups.forEach((g, gi) => {
        const pa = wallA.labels[gi];
        const pb = wallB.labels[gi] ?? pa;
        const q = { x: lerp(pa.x, pb.x, toB), y: lerp(pa.y, pb.y, toB) };
        // Follow the camera (labels keep their font size).
        const p = {
          x: R.x + (q.x - RA.x) * sx,
          y: R.y + R.h / 2 + (q.y - (RA.y + RA.h / 2)) * sy,
        };
        const color = g.kind === "irregular" ? RGB_.amber : RGB_.blue;
        text(c, g.id, p.x, p.y, rgba(RGB_.ink, 0.9 * labA), {
          size: m.fs - 0.5,
        });
        const idW = textWidth(c, g.id, m.fs - 0.5);
        if (!compact || toB < 0.5)
          text(
            c,
            g.modality.toLowerCase(),
            p.x + idW + 10,
            p.y,
            rgba(color, 0.9 * labA),
            { size: m.fs - 0.5 },
          );
      });
    }
    // Mark the recording we followed.
    const oa = a * (1 - toB);
    if (oa > 0.01) {
      ctx.strokeStyle = rgba(RGB_.ink, 0.7 * oa);
      ctx.lineWidth = 1;
      ctx.strokeRect(
        snap(c, R.x) - 3.5,
        snap(c, R.y) - 2.5,
        Math.round(R.w) + 6,
        Math.round(R.h + gapU + bandH) + 5,
      );
      if (!compact) {
        text(
          c,
          "← recording.h5",
          R.x + R.w + 12,
          R.y + R.h / 2 + 4,
          rgba(RGB_.ink2, oa),
          { size: m.fs - 0.5 },
        );
      }
    }
  }

  // Sampler over the whole wall.
  if (P.wallSampler > 0.01 && w > 0.01) {
    const a = P.wallSampler * easeInOut(w);
    const rate = 16;
    const life = 1.5;
    const jNow = Math.floor(time * rate);
    const n = world.wallWindows.length;
    for (let j = jNow - Math.ceil(life * rate); j <= jNow; j++) {
      const age = time - j / rate;
      const wa = windowAlpha(age, life) * a;
      if (wa <= 0.01) continue;
      const pick = world.wallWindows[((j % n) + n) % n];
      const row = world.rows[pick.row];
      const r = cam(wallRows[pick.row]);
      const xa = snap(c, r.x + (pick.start / row.duration) * r.w);
      const xb = Math.max(
        xa + 2,
        snap(c, r.x + (pick.end / row.duration) * r.w),
      );
      const pad = Math.max(1.5, r.h * 0.3);
      ctx.fillStyle = rgba(RGB_.ink, 0.25 * wa);
      ctx.fillRect(xa, r.y - pad, xb - xa, r.h + 2 * pad);
      ctx.strokeStyle = rgba(RGB_.ink, 0.95 * wa);
      ctx.lineWidth = 1;
      ctx.strokeRect(
        xa + 0.5,
        snap(c, r.y - pad) + 0.5,
        xb - xa - 1,
        Math.round(r.h + 2 * pad) - 1,
      );
    }
  }

  /* ------------------------------ batch ----------------------------------- */

  if (P.batch > 0.001) drawBatch(c, world, P, wallRows, cam);
}

function drawBatch(
  c: Ctx,
  world: World,
  P: SceneParams,
  wallRows: Rect[],
  cam: (r: Rect) => Rect,
) {
  const { ctx, m } = c;
  const { W, H, compact } = m;
  const B = world.batch.length;
  const maxLen = world.batchMax;

  const x0 = compact ? m.padL + 4 : W * 0.47;
  const avail = (compact ? W - m.padR - 34 : W - m.padR - 44) - x0;
  const cw = Math.min(compact ? 13 : 18, Math.floor(avail / maxLen));
  const ch = compact ? 9 : 16;
  const gapR = compact ? 4 : 7;
  const total = B * (ch + gapR) - gapR;
  const y0 = compact ? H * 0.42 : H * 0.42 - total / 2;
  const gridW = maxLen * cw - 2;

  const kindRGB = (k: Kind) => (k === "irregular" ? RGB_.amber : RGB_.blue);

  // Header.
  const hy = y0 - (compact ? 10 : 16);
  const hA = easeInOut(clamp01((P.batch - 0.6) / 0.4));
  text(c, `${B} samples`, x0, hy, rgba(RGB_.ink, hA * (1 - P.pad)), {
    weight: 500,
  });
  if (P.pad > 0.01) {
    text(c, "pad", x0, hy, rgba(RGB_.ink, P.pad), { weight: 500 });
    const pw = textWidth(c, "pad ", m.fs, 500);
    text(
      c,
      `→ one tensor [${B}, ${maxLen}], plus a mask`,
      x0 + pw,
      hy,
      rgba(RGB_.ink2, P.pad),
    );
  }
  text(c, "tokens", x0 + gridW + (compact ? 30 : 40), hy, rgba(RGB_.ink3, hA), {
    align: "right",
    size: m.fs - 0.5,
  });

  world.batch.forEach((smp, i) => {
    const t = clamp01((P.batch - i * 0.045) / 0.68);
    const row = world.rows[smp.row];
    const wr = cam(wallRows[smp.row]);
    const src: Rect = {
      x: wr.x + (smp.start / row.duration) * wr.w,
      y: wr.y - 1.5,
      w: Math.max(2, ((smp.end - smp.start) / row.duration) * wr.w),
      h: wr.h + 3,
    };
    const dst: Rect = {
      x: x0,
      y: y0 + i * (ch + gapR),
      w: smp.length * cw - 2,
      h: ch,
    };
    const r = lerpRect(src, dst, t);
    const col = kindRGB(smp.kind);

    // Lit window on the wall before it leaves.
    const lit = clamp01(P.batch * 8);
    if (t < 1) {
      ctx.strokeStyle = rgba(col, lit * 0.9 * (1 - t));
      ctx.lineWidth = 1;
      ctx.strokeRect(
        snap(c, src.x) - 0.5,
        snap(c, src.y) - 0.5,
        Math.round(src.w) + 1,
        Math.round(src.h) + 1,
      );
    }

    // The sample: a solid block that splits into tokens as it lands.
    const split = clamp01((t - 0.75) / 0.25);
    const g = 2 * split;
    const n = smp.length;
    const cellW = (r.w + g) / n - g;
    ctx.fillStyle = rgba(col, lerp(0.5, 0.88, t) * lit);
    if (split <= 0.001) {
      ctx.fillRect(r.x, r.y, Math.max(1.5, r.w), r.h);
    } else {
      for (let j = 0; j < n; j++) {
        ctx.fillRect(
          snap(c, r.x + j * (cellW + g)),
          r.y,
          Math.max(1, cellW),
          r.h,
        );
      }
    }

    // Index and length columns.
    const la = clamp01((t - 0.8) / 0.2);
    if (la > 0.01) {
      text(
        c,
        `${i}`,
        x0 - (compact ? 6 : 10),
        dst.y + ch - (compact ? 1 : 2),
        rgba(RGB_.ink3, la),
        {
          align: "right",
          size: m.fs - 0.5,
        },
      );
      text(
        c,
        `${smp.length}`,
        x0 + gridW + (compact ? 30 : 40),
        dst.y + ch - (compact ? 1 : 2),
        rgba(RGB_.ink2, la),
        {
          align: "right",
          size: m.fs - 0.5,
        },
      );
    }

    // Padding.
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

  // chain, and the model.
  const below = y0 + total + (compact ? 18 : 28);
  if (P.pad > 0.01) {
    const sum = world.batch.reduce((n, b) => n + b.length, 0);
    text(c, "chain", x0, below, rgba(RGB_.ink2, P.pad * 0.9), { weight: 500 });
    const cw2 = textWidth(c, "chain ", m.fs, 500);
    text(
      c,
      `→ concatenates instead: [${sum}], plus batch index`,
      x0 + cw2,
      below,
      rgba(RGB_.ink3, P.pad),
      {},
    );
  }
  if (P.model > 0.01) {
    const a = P.model;
    const ax = snap(c, x0 + gridW / 2) + 0.5;
    const ay0 = below + (compact ? 10 : 16);
    const len = (compact ? 22 : 40) * a;
    ctx.strokeStyle = rgba(RGB_.ink, 0.85);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(ax, ay0);
    ctx.lineTo(ax, ay0 + len);
    ctx.stroke();
    if (a > 0.6) {
      const ha = (a - 0.6) / 0.4;
      ctx.strokeStyle = rgba(RGB_.ink, 0.85 * ha);
      ctx.beginPath();
      ctx.moveTo(ax - 4, ay0 + len - 5);
      ctx.lineTo(ax, ay0 + len);
      ctx.lineTo(ax + 4, ay0 + len - 5);
      ctx.stroke();
    }
    const label = "model(**batch)";
    const size = compact ? 11 : 14;
    const tw = textWidth(c, label, size, 500);
    const bh = compact ? 24 : 34;
    const bw = tw + (compact ? 20 : 32);
    const by = ay0 + (compact ? 22 : 40) + 4;
    const bx = snap(c, ax - bw / 2) + 0.5;
    const ba = clamp01((a - 0.5) / 0.5);
    ctx.strokeStyle = rgba(RGB_.ink, 0.6 * ba);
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
        rgba(RGB_.ink3, ba),
      );
  }
}
