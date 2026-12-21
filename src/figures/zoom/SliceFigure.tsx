// One recording, up close: a `Data` object whose fields are all on one
// timeline, a dashed window gliding along it, and what `data.slice` returns:
// every field cropped to that window, with what each one holds.

import { useMemo } from "react";
import {
  INK,
  MUTE,
  TRACE,
  TRACE_2,
  TRIAL_FILL,
  TRIAL_LINE,
  TYPES,
  type TypeKey,
} from "../../lib/colors";
import { mulberry32, uniform, valueNoise } from "../../lib/random";
import {
  countEvents,
  countSamples,
  makeReachRecording,
  type ReachRecording,
} from "../../lib/synth";
import CanvasFigure from "../ink/CanvasFigure";
import {
  BOX_FILL,
  MONO,
  SANS,
  arrow,
  dashedWindow,
  ease,
  lane,
  roundRect,
  text,
  ticks,
  trace,
  type Box,
} from "../ink/canvas";

const DURATION = 12;
const LEN = 2; // window length, seconds
const UNITS = 8;
const LFP_RATE = 1000;
const STARTS = [4.0, 7.6, 1.4, 9.2, 5.6, 2.8];
const DWELL = 2.6;
const GLIDE = 1.5;

const FIELDS: { key: string; type: TypeKey; h: number }[] = [
  { key: "spikes", type: "irregular", h: 52 },
  { key: "lfp", type: "regular", h: 40 },
  { key: "cursor", type: "regular", h: 34 },
  { key: "trials", type: "interval", h: 26 },
];

interface Rec extends ReachRecording {
  wave: Float32Array;
}

function makeRec(): Rec {
  const r = makeReachRecording(4, DURATION, UNITS, 1, 50);
  // A slow field potential sampled at 1 kHz, readable at this scale.
  const rng = mulberry32(42);
  const n = DURATION * LFP_RATE;
  const wave = new Float32Array(n);
  const p1 = rng() * 6;
  const f1 = uniform(rng, 1.4, 1.8);
  let max = 1e-6;
  for (let i = 0; i < n; i++) {
    const t = i / LFP_RATE;
    wave[i] =
      0.6 * Math.sin(2 * Math.PI * f1 * t + p1) +
      0.3 * Math.sin(2 * Math.PI * 3.3 * t) +
      0.2 * valueNoise(t * 5, 3);
    max = Math.max(max, Math.abs(wave[i]));
  }
  for (let i = 0; i < n; i++) wave[i] /= max;
  return { ...r, wave };
}

interface Layout {
  w: number;
  h: number;
  wide: boolean;
  left: Box;
  right: Box;
  labelW: number;
  lanesL: Box[];
  lanesR: Box[];
  countX: number; // right edge of the counts, in the right box
  arrow: [number, number, number, number];
  sliceAt: [number, number, CanvasTextAlign];
  axisL: number;
  axisR: number;
}

function lanes(x: number, y: number, w: number): Box[] {
  const out: Box[] = [];
  for (const f of FIELDS) {
    out.push({ x, y, w, h: f.h });
    y += f.h + 7;
  }
  return out;
}

function layout(W: number): Layout {
  const wide = W >= 820;
  const lanesH = FIELDS.reduce((a, f) => a + f.h + 7, -7);
  const boxH = 48 + lanesH + 38;
  if (wide) {
    const LW = Math.round(W * 0.5);
    const RW = Math.round(W * 0.33);
    const left = { x: 1, y: 1, w: LW, h: boxH };
    const right = { x: W - RW - 1, y: 1, w: RW, h: boxH };
    const lanesL = lanes(left.x + 14, 48, left.w - 28);
    const lanesR = lanes(right.x + 14, 48, right.w - 28);
    const mid = 48 + lanesH / 2;
    return {
      w: W,
      h: boxH + 2,
      wide,
      left,
      right,
      labelW: 84,
      lanesL,
      lanesR,
      countX: right.x + right.w - 26,
      arrow: [left.x + left.w + 14, mid, right.x - 14, mid],
      sliceAt: [(left.x + left.w + right.x) / 2, mid - 12, "center"],
      axisL: 48 + lanesH + 20,
      axisR: 48 + lanesH + 20,
    };
  }
  const left = { x: 1, y: 1, w: W - 2, h: boxH };
  const top = boxH + 70;
  const right = { x: 1, y: top, w: W - 2, h: boxH };
  const lanesL = lanes(left.x + 10, 48, left.w - 20);
  const lanesR = lanes(right.x + 10, top + 47, right.w - 20);
  const cx = Math.round(W / 2) + 0.5;
  return {
    w: W,
    h: top + boxH + 1,
    wide,
    left,
    right,
    labelW: 66,
    lanesL,
    lanesR,
    countX: right.x + right.w - 20,
    arrow: [cx, boxH + 10, cx, top - 8],
    sliceAt: [cx + 12, boxH + 40, "left"],
    axisL: 48 + lanesH + 20,
    axisR: top + 47 + lanesH + 20,
  };
}

/** Where the window starts at time t: rest, glide, rest. */
function startAt(t: number): number {
  const period = DWELL + GLIDE;
  const k = Math.floor(t / period);
  const u = t - k * period;
  const a = STARTS[k % STARTS.length];
  if (u < DWELL) return a;
  const b = STARTS[(k + 1) % STARTS.length];
  return a + (b - a) * ease((u - DWELL) / GLIDE);
}

function fieldData(
  ctx: CanvasRenderingContext2D,
  rec: Rec,
  key: string,
  t0: number,
  t1: number,
  b: Box,
) {
  if (key === "spikes") {
    ticks(ctx, rec.spikeTimes, rec.spikeUnits, UNITS, t0, t1, b);
  } else if (key === "lfp") {
    trace(ctx, rec.wave, LFP_RATE, t0, t1, b, TRACE, 0.42);
  } else if (key === "cursor") {
    trace(ctx, rec.handVel[1], rec.handRate, t0, t1, b, TRACE_2, 0.46);
    trace(ctx, rec.handVel[0], rec.handRate, t0, t1, b, TRACE, 0.46);
  } else {
    const sx = b.w / (t1 - t0);
    ctx.save();
    ctx.beginPath();
    ctx.rect(b.x - 1, b.y - 2, b.w + 2, b.h + 4);
    ctx.clip();
    for (const iv of rec.trials) {
      if (iv.end <= t0 || iv.start >= t1) continue;
      roundRect(
        ctx,
        {
          x: b.x + (iv.start - t0) * sx,
          y: b.y,
          w: (iv.end - iv.start) * sx,
          h: b.h,
        },
        2.5,
        TRIAL_FILL,
        TRIAL_LINE,
        1,
      );
    }
    ctx.restore();
  }
}

function axis(
  ctx: CanvasRenderingContext2D,
  x: number,
  w: number,
  y: number,
  marks: [number, string][],
  span: number,
) {
  ctx.fillStyle = MUTE;
  ctx.fillRect(x, Math.round(y), w, 1);
  for (const [t, label] of marks) {
    const px = Math.round(x + (t / span) * w);
    ctx.fillStyle = MUTE;
    ctx.fillRect(px, Math.round(y), 1, 4);
    text(
      ctx,
      label,
      px,
      y + 16,
      `400 10.5px ${MONO}`,
      MUTE,
      t === 0 ? "left" : t === span ? "right" : "center",
    );
  }
}

const fmt = (n: number) => n.toLocaleString("en-US");

function SliceFigure() {
  const rec = useMemo(makeRec, []);
  const draw = useMemo(
    () => (ctx: CanvasRenderingContext2D, L: Layout, t: number) => {
      const s = Math.round(startAt(t) * 10) / 10;
      const sRaw = startAt(t);
      const e = s + LEN;

      // The recording
      roundRect(ctx, L.left, 14, BOX_FILL, INK, 2);
      const tw = text(ctx, "data", L.left.x + 16, 31, `700 19px ${MONO}`, INK);
      text(
        ctx,
        "one recording",
        L.left.x + 16 + tw + 12,
        30,
        `400 13.5px ${SANS}`,
        MUTE,
      );
      const dataL = (b: Box): Box => ({
        x: b.x + L.labelW,
        y: b.y + 7,
        w: b.w - L.labelW - 12,
        h: b.h - 14,
      });
      FIELDS.forEach((f, i) => {
        const b = L.lanesL[i];
        lane(ctx, b, f.type);
        text(
          ctx,
          f.key,
          b.x + 11,
          b.y + b.h / 2 + 4.5,
          `700 12.5px ${MONO}`,
          INK,
        );
        fieldData(ctx, rec, f.key, 0, DURATION, dataL(b));
      });
      const d0 = dataL(L.lanesL[0]);
      axis(
        ctx,
        d0.x,
        d0.w,
        L.axisL,
        [0, 2, 4, 6, 8, 10, 12].map((v) => [v, v === 12 ? "12 s" : `${v}`]),
        DURATION,
      );

      // The window, gliding
      const sx = d0.w / DURATION;
      const top = L.lanesL[0].y - 4;
      const bot = L.lanesL[3].y + L.lanesL[3].h + 4;
      dashedWindow(
        ctx,
        { x: d0.x + sRaw * sx, y: top, w: LEN * sx, h: bot - top },
        1,
        0.5,
        1.5,
      );

      // data.slice(...)
      const [ax0, ay0, ax1, ay1] = L.arrow;
      arrow(ctx, ax0, ay0, ax1, ay1);
      text(
        ctx,
        `data.slice(${s.toFixed(1)}, ${e.toFixed(1)})`,
        L.sliceAt[0],
        L.sliceAt[1],
        `700 13px ${MONO}`,
        INK,
        L.sliceAt[2],
      );

      // What it returns
      roundRect(ctx, L.right, 14, BOX_FILL, INK, 2);
      text(
        ctx,
        "window",
        L.right.x + 16,
        L.right.y + 30,
        `700 19px ${MONO}`,
        INK,
      );
      const nSpikes = countEvents(rec.spikeTimes, s, e);
      const nLfp = countSamples(LFP_RATE, rec.wave.length, s, e);
      const nCursor = countSamples(rec.handRate, rec.handVel[0].length, s, e);
      const nTrials = rec.trials.filter(
        (iv) => iv.end > s && iv.start < e,
      ).length;
      const counts = [
        `${nSpikes} spikes`,
        `${fmt(nLfp)} samples`,
        `${fmt(nCursor)} samples`,
        `${nTrials} trial${nTrials === 1 ? "" : "s"}`,
      ];
      const countW = L.wide ? 100 : 108;
      FIELDS.forEach((f, i) => {
        const b = L.lanesR[i];
        lane(ctx, b, f.type);
        const d = {
          x: b.x + 10,
          y: b.y + 7,
          w: b.w - 20 - countW,
          h: b.h - 14,
        };
        fieldData(ctx, rec, f.key, s, e, d);
        text(
          ctx,
          counts[i],
          L.countX,
          b.y + b.h / 2 + 4,
          `500 11.5px ${MONO}`,
          TYPES[f.type].ink,
          "right",
        );
      });
      const r0 = L.lanesR[0];
      axis(
        ctx,
        r0.x + 10,
        r0.w - 20 - countW,
        L.axisR,
        [
          [0, "0"],
          [LEN, "2 s"],
        ],
        LEN,
      );
    },
    [rec],
  );

  return (
    <CanvasFigure
      layout={layout}
      draw={draw}
      label="A recording with spikes, lfp, cursor and trials on one timeline. A dashed two-second window glides along it, and data.slice returns every field cropped to that window: a few dozen spikes, 2,000 lfp samples, 200 cursor samples and the trials that overlap it."
    />
  );
}

export default SliceFigure;
