// One window, up close: four lines run in turn. Opening the file and slicing
// it read nothing (the recording stays gray); each field access reads that
// field, inside the window only, which fills in with its data type's color.

import { useMemo } from "react";
import {
  FAINT,
  INK,
  MUTE,
  TRACE,
  TRIAL_FILL,
  TRIAL_LINE,
  TYPES,
  WINDOW_TINT,
  type TypeKey,
} from "../../lib/colors";
import {
  countEvents,
  countSamples,
  makeReachRecording,
  type ReachRecording,
} from "../../lib/synth";
import CanvasFigure from "../ink/CanvasFigure";
import {
  BOX_FILL,
  GHOST,
  GHOST_FILL,
  MONO,
  SANS,
  clamp01,
  dashedWindow,
  roundRect,
  text,
  ticks,
  trace,
  type Box,
} from "../ink/canvas";

const DURATION = 16;
const T0 = 8.0;
const T1 = 10.0; // an eighth of the recording
const UNITS = 7;

const LINES = [
  'data = Data.load("recording.h5")',
  "window = data.slice(8.0, 10.0)",
  "window.cursor.vel",
  "window.spikes.timestamps",
];
const STEP_AT = [0.5, 2.0, 3.6, 5.2];
const LOOP = 10.5;
const FADE = 0.6;

type Key = "spikes" | "lfp" | "cursor" | "trials" | "units";
const FIELDS: { key: Key; type: TypeKey; h: number; readAt?: number }[] = [
  { key: "spikes", type: "irregular", h: 46, readAt: 3 },
  { key: "lfp", type: "regular", h: 34 },
  { key: "cursor", type: "regular", h: 34, readAt: 2 },
  { key: "trials", type: "interval", h: 24 },
  { key: "units", type: "arraydict", h: 24 },
];

interface Layout {
  w: number;
  h: number;
  wide: boolean;
  code: Box;
  lineH: number;
  file: Box;
  labelW: number;
  lanes: Box[];
  tallyY: number;
}

function layout(W: number): Layout {
  const wide = W >= 820;
  const lineH = wide ? 40 : 34;
  const lanesH = FIELDS.reduce((a, f) => a + f.h + 7, -7);
  const fileH = 48 + lanesH + 46;
  if (wide) {
    const CW = Math.min(380, Math.round(W * 0.33));
    const code = { x: 1, y: 48, w: CW, h: LINES.length * lineH + 20 };
    const file = { x: CW + 40, y: 1, w: W - CW - 41, h: fileH };
    return {
      w: W,
      h: fileH + 2,
      wide,
      code,
      lineH,
      file,
      labelW: 86,
      lanes: stack(file.x + 14, 48, file.w - 28),
      tallyY: fileH - 16,
    };
  }
  const code = { x: 1, y: 1, w: W - 2, h: LINES.length * lineH + 16 };
  const top = code.h + 20;
  const file = { x: 1, y: top, w: W - 2, h: fileH };
  return {
    w: W,
    h: top + fileH + 1,
    wide,
    code,
    lineH,
    file,
    labelW: 66,
    lanes: stack(file.x + 10, top + 47, file.w - 20),
    tallyY: top + fileH - 16,
  };
}

function stack(x: number, y: number, w: number): Box[] {
  return FIELDS.map((f) => {
    const b = { x, y, w, h: f.h };
    y += f.h + 7;
    return b;
  });
}

function fieldData(
  ctx: CanvasRenderingContext2D,
  rec: ReachRecording,
  key: Key,
  b: Box,
  t0: number,
  t1: number,
  color: string | null,
) {
  if (key === "spikes") {
    ticks(
      ctx,
      rec.spikeTimes,
      rec.spikeUnits,
      UNITS,
      t0,
      t1,
      b,
      color ?? GHOST,
    );
  } else if (key === "lfp") {
    trace(ctx, rec.lfp[0], rec.lfpRate, t0, t1, b, color ?? GHOST, 0.4, 1);
  } else if (key === "cursor") {
    trace(ctx, rec.handVel[0], rec.handRate, t0, t1, b, color ?? GHOST, 0.46);
  } else if (key === "trials") {
    const sx = b.w / (t1 - t0);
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
        2,
        color ? TRIAL_FILL : "#e4e6e9",
        color ? TRIAL_LINE : GHOST,
        1,
      );
    }
  } else {
    // a static table: a few rows, no time axis
    for (let i = 0; i < 6; i++) {
      roundRect(
        ctx,
        { x: b.x + i * 34, y: b.y + 1, w: 28, h: b.h - 2 },
        2,
        "#e4e6e9",
        null,
      );
    }
  }
}

function LazyFigure() {
  const rec = useMemo(
    () => makeReachRecording(22, DURATION, UNITS, 1, 200),
    [],
  );
  const draw = useMemo(
    () => (ctx: CanvasRenderingContext2D, L: Layout, t: number) => {
      const local = t % LOOP;
      const step = STEP_AT.filter((s) => local >= s).length - 1;
      const fade = 1 - clamp01((local - (LOOP - FADE)) / FADE);

      // The four lines, run in turn
      roundRect(ctx, L.code, 12, BOX_FILL, INK, 2);
      LINES.forEach((line, i) => {
        const y = L.code.y + 10 + i * L.lineH;
        const ran = step >= i && fade > 0.5;
        const active = step === i && fade > 0.5;
        if (active) {
          ctx.save();
          ctx.globalAlpha = 0.45;
          ctx.fillStyle = WINDOW_TINT;
          ctx.fillRect(L.code.x + 2, y, L.code.w - 4, L.lineH);
          ctx.restore();
          ctx.fillStyle = INK;
          ctx.fillRect(L.code.x + 2, y, 3, L.lineH);
        }
        text(
          ctx,
          line,
          L.code.x + 16,
          y + L.lineH / 2 + 4.5,
          `${active ? 600 : 400} ${L.wide ? 13 : 12}px ${MONO}`,
          ran ? INK : FAINT,
        );
      });

      // The file
      roundRect(ctx, L.file, 14, BOX_FILL, INK, 2);
      text(
        ctx,
        "recording.h5",
        L.file.x + 16,
        L.file.y + 30,
        `700 19px ${MONO}`,
        INK,
      );
      const data = (b: Box): Box => ({
        x: b.x + L.labelW,
        y: b.y + 7,
        w: b.w - L.labelW - 12,
        h: b.h - 14,
      });
      const d0 = data(L.lanes[0]);
      const sx = d0.w / DURATION;
      const win = { x: d0.x + T0 * sx, w: (T1 - T0) * sx };
      const read: string[] = [];
      FIELDS.forEach((f, i) => {
        const b = L.lanes[i];
        const lit = f.readAt !== undefined && step >= f.readAt && fade > 0;
        roundRect(ctx, b, 6, GHOST_FILL, lit ? INK : GHOST, 1.5);
        text(
          ctx,
          f.key,
          b.x + 11,
          b.y + b.h / 2 + 4.5,
          `700 12.5px ${MONO}`,
          lit ? INK : MUTE,
        );
        const d = data(b);
        if (f.key === "units") {
          fieldData(ctx, rec, f.key, d, 0, DURATION, null);
          return;
        }
        fieldData(ctx, rec, f.key, d, 0, DURATION, null);
        if (lit) {
          // The read: this field, inside the window, in full color.
          ctx.save();
          ctx.globalAlpha = fade;
          ctx.beginPath();
          ctx.rect(win.x, b.y + 1.5, win.w, b.h - 3);
          ctx.clip();
          ctx.fillStyle = TYPES[f.type].fill;
          ctx.fillRect(win.x, b.y, win.w, b.h);
          fieldData(
            ctx,
            rec,
            f.key,
            d,
            0,
            DURATION,
            f.key === "spikes" ? "#30343b" : TRACE,
          );
          ctx.restore();
          const n =
            f.key === "cursor"
              ? countSamples(rec.handRate, rec.handVel[0].length, T0, T1)
              : countEvents(rec.spikeTimes, T0, T1);
          const name = f.key === "cursor" ? "cursor.vel" : "spikes.timestamps";
          const unit = f.key === "cursor" ? "samples" : "spikes";
          read.unshift(L.wide ? `${name} ${n} ${unit}` : `${name} (${n})`);
        }
      });

      // The slice's window
      if (step >= 1 && fade > 0) {
        const top = L.lanes[0].y - 4;
        const bot = L.lanes[3].y + L.lanes[3].h + 4;
        const open = clamp01((local - STEP_AT[1]) / 0.35);
        const w = win.w * (0.2 + 0.8 * open);
        dashedWindow(
          ctx,
          { x: win.x + (win.w - w) / 2, y: top, w, h: bot - top },
          fade,
          0.32,
          1.5,
        );
      }

      // What has been read
      ctx.fillStyle = "#e2e4e8";
      ctx.fillRect(L.file.x + 14, L.tallyY - 18, L.file.w - 28, 1);
      const tx = L.file.x + 16;
      const lw = text(
        ctx,
        L.wide ? "read from disk: " : "read: ",
        tx,
        L.tallyY,
        `400 12.5px ${SANS}`,
        MUTE,
      );
      text(
        ctx,
        read.length ? read.join(",  ") : "nothing yet",
        tx + lw,
        L.tallyY,
        `500 ${L.wide ? 12 : 10.5}px ${MONO}`,
        read.length ? INK : MUTE,
      );
    },
    [rec],
  );

  return (
    <CanvasFigure
      layout={layout}
      draw={draw}
      startT={STEP_AT[3] + 0.6}
      label="Four lines run in turn. Opening recording.h5 and slicing it from 8 to 10 seconds read nothing, and the file stays gray. window.cursor.vel then reads only the cursor field inside the window, which fills in blue; window.spikes.timestamps reads only the spikes inside the window, which fill in yellow."
    />
  );
}

export default LazyFigure;
