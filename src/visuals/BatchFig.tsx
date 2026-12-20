import { useCallback } from "react";
import { INK, easeInOut, rgba, snap, strokeBox, text } from "./draw";
import { Plot } from "./Plot";
import { BATCH_SIZE as B, counts, drawTokens, hatch, tokens } from "./shared";

const ARRIVE = 0.085; // seconds per sample
const PAD = 0.8;
const HOLD = 3.2;
const FADE = 0.5;
const CYCLE = B * ARRIVE + PAD + HOLD + FADE;

/** Station 6: `collate` pads uneven samples into one rectangle. */
export function BatchFig() {
  const draw = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, _h: number, t: number) => {
      const all = counts();
      const cycle = Math.floor(t / CYCLE);
      const local = t - cycle * CYCLE;
      const c = all[cycle % all.length];
      const tk = tokens()[cycle % all.length];
      const max = Math.max(...c);
      const total = c.reduce((a, b) => a + b, 0);
      const arrived = Math.min(B, Math.floor(local / ARRIVE) + 1);
      const padP = easeInOut((local - B * ARRIVE) / PAD);
      const fade = 1 - easeInOut((local - (B * ARRIVE + PAD + HOLD)) / FADE);

      const gx = 28; // gutter for sample indices
      const x0 = gx;
      const x1 = w - 1;
      const W = x1 - x0;
      const y0 = 30;
      const ROW = 5;
      const PITCH = 7;

      text(ctx, 'batch["spike_times"]', 0, 12, INK.text, 12, "left", 500);
      text(
        ctx,
        padP > 0.5
          ? `shape (${B}, ${max})`
          : `${arrived} samples, uneven lengths`,
        x1,
        12,
        INK.muted,
        11.5,
        "right",
      );

      ctx.globalAlpha = fade;
      for (let i = 0; i < B; i++) {
        const y = y0 + i * PITCH;
        if (i % 8 === 0 || i === B - 1)
          text(ctx, String(i), gx - 10, y + 5, INK.faint, 10, "right");
        if (i >= arrived) continue;
        const len = (c[i] / max) * W;
        drawTokens(ctx, tk[i], x0, y, W / max, ROW);
        const padW = (W - len) * padP;
        hatch(ctx, x0 + len, y, padW, ROW);
      }
      if (padP > 0)
        strokeBox(
          ctx,
          x0 - 3,
          y0 - 3,
          W + 3,
          B * PITCH + 4,
          rgba(INK.text, 0.6 * padP),
        );

      // The same samples, chained instead of padded.
      const cy = y0 + B * PITCH + 46;
      ctx.globalAlpha = 1;
      text(ctx, "chain(...) instead", 0, cy - 12, INK.text, 12, "left", 500);
      const arrivedTotal = c.slice(0, arrived).reduce((a, b) => a + b, 0);
      text(
        ctx,
        `shape (${fade > 0 ? arrivedTotal : total},)`,
        x1,
        cy - 12,
        INK.muted,
        11.5,
        "right",
      );
      ctx.globalAlpha = fade;
      let x = x0;
      for (let i = 0; i < arrived; i++) {
        const len = (c[i] / total) * W;
        ctx.fillStyle = rgba(INK.irregular, i % 2 ? 0.5 : 0.85);
        ctx.fillRect(snap(x), cy, Math.max(1, snap(x + len) - snap(x) - 1), 10);
        x += len;
      }
      ctx.globalAlpha = 1;
      text(
        ctx,
        w < 480
          ? "track_batch(...): each element's sample"
          : "track_batch(...) records which sample each element came from",
        x0,
        cy + 30,
        INK.muted,
        11,
      );
      // legend for the padding
      const ly = cy + 54;
      for (let j = 0; j < 7; j++) {
        ctx.fillStyle = rgba(INK.irregular, 0.35 + j * 0.1);
        ctx.fillRect(x0 + j * 2, ly - 8, 1, 6);
      }
      text(ctx, "one spike, shaded by unit", x0 + 20, ly - 2, INK.muted, 11);
      hatch(ctx, x0 + 228, ly - 8, 14, 6);
      text(ctx, "padding", x0 + 248, ly - 2, INK.muted, 11);
    },
    [],
  );

  return (
    <Plot
      height={384}
      draw={draw}
      staticTime={B * ARRIVE + PAD + 1}
      label="Thirty-two samples with different numbers of spikes arrive one by one and are padded to the longest, forming a rectangle of shape 32 by the maximum length. Below, the same samples are chained end to end into one long array."
    />
  );
}
