import { useCallback } from "react";
import { INK, rgba, snap, strokeBox, text, easeInOut } from "./draw";
import { counts, drawTokens, hatch, tokens } from "./shared";
import { Plot } from "./Plot";

const STEP = 2.4; // seconds per iteration

function arrow(
  ctx: CanvasRenderingContext2D,
  x0: number,
  x1: number,
  y: number,
  color: string,
) {
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x0, snap(y) + 0.5);
  ctx.lineTo(x1 - 6, snap(y) + 0.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x1, y + 0.5);
  ctx.lineTo(x1 - 7, y - 3.5);
  ctx.lineTo(x1 - 7, y + 4.5);
  ctx.fill();
}

/** Station 7: each padded batch goes into any nn.Module as keyword args. */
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
      text(ctx, `step ${k + 1}`, w - 1, 12, INK.muted, 11.5, "right");

      // The batch, as built in the previous figure.
      const bx = 0;
      const by = 36;
      const bw = narrow ? 104 : 150;
      const pitch = 3;
      for (let i = 0; i < c.length; i++) {
        const len = (c[i] / max) * bw;
        drawTokens(ctx, tk[i], bx, by + i * pitch, bw / max, 2);
        hatch(ctx, bx + len, by + i * pitch, bw - len, 2);
      }
      strokeBox(
        ctx,
        bx - 2,
        by - 2,
        bw + 3,
        c.length * pitch + 2,
        INK.hairStrong,
      );
      const bh = c.length * pitch;
      const shape = `(32, ${max})`;
      text(ctx, `spike_times ${shape}`, bx, by + bh + 22, INK.text, 11.5);
      text(ctx, `spike_units ${shape}`, bx, by + bh + 40, INK.text, 11.5);

      // model(**batch)
      const mx = bx + bw + (narrow ? 34 : 64);
      const mw = narrow ? 112 : 168;
      const my = by + bh / 2 - 34;
      const midY = by + bh / 2;
      strokeBox(ctx, mx, my, mw, 68, INK.muted);
      text(
        ctx,
        "model(**batch)",
        mx + mw / 2,
        midY - 2,
        INK.text,
        12,
        "center",
        500,
      );
      text(
        ctx,
        "any nn.Module",
        mx + mw / 2,
        midY + 16,
        INK.muted,
        11,
        "center",
      );
      arrow(ctx, bx + bw + 8, mx - 6, midY, INK.hairStrong);

      const ox = mx + mw + (narrow ? 34 : 64);
      arrow(ctx, mx + mw + 6, ox - 8, midY, INK.hairStrong);
      text(ctx, "output", ox, midY + 4, INK.text, 12);

      // A pulse carries each batch into the model, then the output out.
      const p1 = easeInOut(local / 0.35);
      const p2 = easeInOut((local - 0.45) / 0.3);
      const dot = (x: number, a: number) => {
        ctx.fillStyle = rgba(INK.text, a);
        ctx.fillRect(snap(x) - 2, snap(midY) - 1.5, 4, 4);
      };
      if (local < 0.4) dot(bx + bw + 8 + (mx - 14 - bx - bw - 8) * p1, 1 - p2);
      if (local > 0.45 && local < 0.8)
        dot(mx + mw + 6 + (ox - 16 - mx - mw - 6) * p2, 1);
    },
    [],
  );

  return (
    <Plot
      height={190}
      draw={draw}
      staticTime={1}
      label="For each batch from the loader, the padded spike_times and spike_units tensors go into model(**batch), any nn.Module, which returns an output. The tensor shapes change from batch to batch."
    />
  );
}
