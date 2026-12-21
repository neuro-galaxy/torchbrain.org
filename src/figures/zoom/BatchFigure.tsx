// The batch, up close: eight samples hold different numbers of spikes, one
// cell per spike time (its tick is where in the window it fell). `collate`
// pads them into one rectangle, and the rectangle goes into the model.

import { useMemo } from "react";
import { INK, MUTE, TYPES } from "../../lib/colors";
import { mulberry32 } from "../../lib/random";
import CanvasFigure from "../ink/CanvasFigure";
import {
  MODEL_FILL,
  MODEL_LINE,
  MONO,
  SANS,
  SPIKE_INK,
  arrow,
  clamp01,
  ease,
  hatch,
  roundRect,
  text,
  type Box,
} from "../ink/canvas";

const B = 8;
const MAX = 13;

// The cycle, in seconds.
const ROW_S = 0.22;
const PAD_AT = B * ROW_S + 0.5;
const PAD_S = 0.6;
const SEND_AT = PAD_AT + PAD_S + 1.3;
const SEND_S = 0.9;
const FADE_AT = SEND_AT + SEND_S + 2.6;
const CYCLE = FADE_AT + 0.5;

/** Spike times (0 to 1, sorted) of each sample of a few batches. */
function makeBatches(): number[][][] {
  const rng = mulberry32(17);
  return Array.from({ length: 4 }, () =>
    Array.from({ length: B }, () => {
      const n = 3 + Math.floor(rng() * (MAX - 2));
      return Array.from({ length: n }, () => rng()).sort((a, b) => a - b);
    }),
  );
}

interface Layout {
  w: number;
  h: number;
  box: Box;
  gx: number; // grid left
  gy: number; // grid top
  cw: number;
  ch: number;
  gap: number;
  model: Box;
}

function layout(W: number): Layout {
  const phone = W < 480;
  const gap = phone ? 3 : 4;
  const gx = 16 + 20;
  const cw = Math.min(30, Math.floor((W - gx - 18 - (MAX - 1) * gap) / MAX));
  const ch = phone ? 18 : 22;
  const gy = 66;
  const box = { x: 1, y: 1, w: W - 2, h: gy + B * (ch + gap) - gap + 46 };
  const model = { x: 1, y: box.y + box.h + 34, w: W - 2, h: 48 };
  return { w: W, h: model.y + model.h + 1, box, gx, gy, cw, ch, gap, model };
}

function BatchFigure() {
  const batches = useMemo(makeBatches, []);
  const draw = useMemo(
    () => (ctx: CanvasRenderingContext2D, L: Layout, t: number) => {
      const n = Math.floor(t / CYCLE);
      const local = t - n * CYCLE;
      const rows = batches[n % batches.length];
      const max = Math.max(...rows.map((r) => r.length));
      const padP = ease((local - PAD_AT) / PAD_S);
      const sendP = clamp01((local - SEND_AT) / SEND_S);
      const fade = 1 - ease((local - FADE_AT) / 0.5);
      const cx = (k: number) => L.gx + k * (L.cw + L.gap);
      const cy = (i: number) => L.gy + i * (L.ch + L.gap);

      roundRect(ctx, L.box, 12, TYPES.interval.fill, INK, 2);
      const tx = L.box.x + 15;
      const tw = text(ctx, "collate", tx, 30, `700 16px ${MONO}`, INK);
      if (L.w >= 420)
        text(
          ctx,
          "a batch of 8, padded to the longest",
          tx + tw + 10,
          30,
          `400 12.5px ${SANS}`,
          MUTE,
        );
      const arrived = Math.min(B, Math.floor(local / ROW_S) + 1);
      text(ctx, 'batch["spike_times"]', tx, L.gy - 12, `500 12px ${MONO}`, INK);
      text(
        ctx,
        padP > 0.5 ? `shape (${B}, ${max})` : `${arrived} samples`,
        L.box.x + L.box.w - 15,
        L.gy - 12,
        `500 12px ${MONO}`,
        padP > 0.5 ? INK : MUTE,
        "right",
      );

      ctx.save();
      ctx.globalAlpha = fade;
      for (let i = 0; i < B; i++) {
        text(
          ctx,
          String(i),
          L.gx - 10,
          cy(i) + L.ch / 2 + 4,
          `400 10.5px ${MONO}`,
          MUTE,
          "right",
        );
        const at = i * ROW_S;
        if (local < at) continue;
        const row = rows[i];
        // its spikes, one cell each, written in left to right
        const shown = Math.min(
          row.length,
          Math.floor(((local - at) / 0.2) * row.length) + 1,
        );
        for (let k = 0; k < shown; k++) {
          const b = { x: cx(k), y: cy(i), w: L.cw, h: L.ch };
          roundRect(ctx, b, 2.5, TYPES.irregular.fill, INK, 1);
          ctx.fillStyle = SPIKE_INK;
          ctx.fillRect(
            Math.round(b.x + 3 + row[k] * (b.w - 7)),
            b.y + 4,
            1.5,
            b.h - 8,
          );
        }
        // padding, up to the longest sample
        if (padP > 0) {
          ctx.save();
          ctx.globalAlpha = fade * padP;
          for (let k = row.length; k < max; k++) {
            const b = { x: cx(k), y: cy(i), w: L.cw, h: L.ch };
            hatch(ctx, b);
            roundRect(ctx, b, 2.5, null, "#aeb3ba", 1);
          }
          ctx.restore();
        }
      }
      ctx.restore();

      // the rectangle
      if (padP > 0 && fade > 0) {
        ctx.save();
        ctx.globalAlpha = padP * fade;
        roundRect(
          ctx,
          {
            x: L.gx - 4,
            y: L.gy - 4,
            w: max * (L.cw + L.gap) - L.gap + 8,
            h: B * (L.ch + L.gap) - L.gap + 8,
          },
          5,
          null,
          INK,
          1.5,
        );
        ctx.restore();
      }
      const legendY = L.box.y + L.box.h - 17;
      roundRect(
        ctx,
        { x: tx, y: legendY - 10, w: 16, h: 12 },
        2,
        TYPES.irregular.fill,
        INK,
        1,
      );
      ctx.fillStyle = SPIKE_INK;
      ctx.fillRect(tx + 7, legendY - 7, 1.5, 6);
      const lw = text(
        ctx,
        "one spike time",
        tx + 22,
        legendY,
        `400 12px ${SANS}`,
        MUTE,
      );
      const px = tx + 22 + lw + 20;
      hatch(ctx, { x: px, y: legendY - 10, w: 16, h: 12 });
      roundRect(
        ctx,
        { x: px, y: legendY - 10, w: 16, h: 12 },
        2,
        null,
        "#aeb3ba",
        1,
      );
      text(ctx, "padding", px + 22, legendY, `400 12px ${SANS}`, MUTE);

      // -> model
      const ax = Math.round(L.w / 2) + 0.5;
      const a0 = L.box.y + L.box.h + 3;
      const a1 = L.model.y - 3;
      arrow(ctx, ax, a0, ax, a1);
      if (sendP > 0 && sendP < 1) {
        const p = ease(sendP);
        ctx.save();
        ctx.globalAlpha = 1 - clamp01((p - 0.45) / 0.35);
        roundRect(
          ctx,
          { x: ax - 10.5, y: a0 + (a1 - a0 - 14) * p, w: 21, h: 8 },
          2,
          TYPES.interval.fill,
          INK,
          1,
        );
        ctx.restore();
      }
      const glow = sendP > 0 && sendP < 1 ? Math.sin(Math.PI * sendP) : 0;
      const shade = Math.round(239 - 20 * glow);
      roundRect(
        ctx,
        L.model,
        10,
        glow ? `rgb(${shade},${shade},${shade + 2})` : MODEL_FILL,
        MODEL_LINE,
        2,
      );
      const my = L.model.y + L.model.h / 2 + 5;
      const mw = text(
        ctx,
        "model(**batch)",
        L.model.x + 15,
        my,
        `700 14px ${MONO}`,
        INK,
      );
      text(
        ctx,
        "any nn.Module",
        L.model.x + 15 + mw + 12,
        my,
        `400 12.5px ${SANS}`,
        MUTE,
      );
    },
    [batches],
  );

  return (
    <CanvasFigure
      layout={layout}
      draw={draw}
      startT={PAD_AT + PAD_S + 0.3}
      label="Eight samples arrive in collate with different numbers of spikes, one cell per spike time. collate pads them to the longest with padding cells, forming one rectangle, which then goes into the model as model(**batch)."
    />
  );
}

export default BatchFigure;
