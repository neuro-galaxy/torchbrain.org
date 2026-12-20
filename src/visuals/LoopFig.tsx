import { useCallback } from "react";
import { INK, easeInOut, snap, strokeBox, text, vline } from "./draw";
import { Plot } from "./Plot";
import { counts, drawTokens, hatch, tokens } from "./shared";

const STEP = 3.2; // seconds per iteration

function arrow(
  ctx: CanvasRenderingContext2D,
  x0: number,
  x1: number,
  y: number,
  color: string,
) {
  const yy = snap(y) + 0.5;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x0, yy);
  ctx.lineTo(x1 - 6, yy);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x1, yy);
  ctx.lineTo(x1 - 7, yy - 4);
  ctx.lineTo(x1 - 7, yy + 4);
  ctx.fill();
}

const NN = [
  "RotaryCrossAttention",
  "RotarySelfAttention",
  "InfiniteVocabEmbedding",
  "RotaryTimeEmbedding",
];

/**
 * Station 7: each padded batch from the loader goes into any nn.Module as
 * keyword arguments; torch_brain's own layers and models are one option.
 */
export function LoopFig() {
  const draw = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, _h: number, t: number) => {
      const all = counts();
      const k = Math.floor(t / STEP);
      const local = (t - k * STEP) / STEP;
      const c = all[k % all.length];
      const tk = tokens()[k % all.length];
      const max = Math.max(...c);
      const narrow = w < 480;

      text(ctx, "for batch in loader:", 0, 12, INK.text, 12, "left", 500);
      text(ctx, `batch ${k + 1}`, w - 1, 12, INK.muted, 11.5, "right");

      // The batch, as built in the previous figure.
      const bx = 0;
      const by = 40;
      const bw = narrow ? 112 : 250;
      const pitch = narrow ? 4 : 6;
      const rowH = pitch - 1;
      for (let i = 0; i < c.length; i++) {
        const len = (c[i] / max) * bw;
        drawTokens(ctx, tk[i], bx, by + i * pitch, bw / max, rowH);
        hatch(ctx, bx + len, by + i * pitch, bw - len, rowH);
      }
      const bh = c.length * pitch;
      strokeBox(ctx, bx - 3, by - 3, bw + 5, bh + 4, INK.hairStrong);
      const shape = `(32, ${max})`;
      const fs = narrow ? 10.5 : 11.5;
      ["spike_times", "spike_units"].forEach((key, j) => {
        const yy = by + bh + 22 + j * 18;
        text(ctx, key, bx, yy, INK.text, fs);
        if (narrow) text(ctx, shape, bx + 84, yy, INK.muted, fs);
        else text(ctx, shape, bx + bw, yy, INK.muted, fs, "right");
      });

      // model(**batch)
      const gap = narrow ? 26 : 56;
      const mx = bx + bw + gap;
      const ox = narrow ? w - 44 : w - 64;
      const mw = ox - gap - mx;
      const mh = narrow ? 72 : 112;
      const midY = by + bh / 2;
      const my = Math.round(midY - mh / 2);
      strokeBox(ctx, mx, my, mw, mh, INK.muted);
      text(
        ctx,
        "model(**batch)",
        mx + mw / 2,
        midY - 3,
        INK.text,
        narrow ? 11.5 : 13,
        "center",
        500,
      );
      text(
        ctx,
        "any nn.Module",
        mx + mw / 2,
        midY + 16,
        INK.muted,
        fs,
        "center",
      );
      arrow(ctx, bx + bw + 8, mx - 6, midY, INK.hairStrong);
      arrow(ctx, mx + mw + 6, ox - 6, midY, INK.hairStrong);
      text(ctx, "output", ox, midY + 4, INK.text, narrow ? 11 : 12);

      // A pulse carries each batch in, then the output out.
      const p1 = easeInOut(local / 0.3);
      const p2 = easeInOut((local - 0.42) / 0.25);
      const dot = (x: number) => {
        ctx.fillStyle = INK.text;
        ctx.fillRect(snap(x) - 2, snap(midY) - 1.5, 4, 4);
      };
      if (local < 0.32) dot(bx + bw + 10 + (mx - 18 - bx - bw - 10) * p1);
      if (local > 0.42 && local < 0.7)
        dot(mx + mw + 8 + (ox - 18 - mx - mw - 8) * p2);

      // ... or start from torch_brain's layers and models.
      const lx = narrow ? 0 : mx;
      const ly = narrow ? by + bh + 84 : my + mh + 44;
      if (!narrow) {
        for (let y = my + mh + 4; y < ly - 18; y += 6)
          vline(ctx, mx + 16, y, Math.min(ly - 18, y + 3), INK.faint);
      }
      text(ctx, "or build it from", lx, ly - 4, INK.muted, fs);
      const rows: [string, string[]][] = [
        ["torch_brain.nn", NN],
        ["torch_brain.models", ["POYO"]],
      ];
      // one name per line, so nothing can run past the right edge
      let y = ly + 20;
      for (const [mod, names] of rows) {
        text(ctx, mod, lx, y, INK.text, narrow ? 11 : 12, "left", 600);
        y += 18;
        for (const name of names) {
          text(ctx, name, lx, y, INK.text2, fs);
          y += 17;
        }
        y += 10;
      }
    },
    [],
  );

  return (
    <Plot
      height={(w) => (w < 480 ? 410 : 404)}
      draw={draw}
      staticTime={1}
      label="For each batch from the loader, the padded spike_times and spike_units tensors go into model(**batch), any nn.Module, which returns an output. The model can be built from torch_brain.nn layers (RotaryCrossAttention, RotarySelfAttention, InfiniteVocabEmbedding, RotaryTimeEmbedding) or torch_brain.models.POYO."
    />
  );
}
