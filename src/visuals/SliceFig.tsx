import { useCallback } from "react";
import { mulberry32, uniform } from "../lib/random";
import { lowerBound } from "../lib/synth";
import { recording } from "../lib/world";
import { INK, easeInOut, hline, rgba, strokeBox, text, timeAxis } from "./draw";
import { dashedV, drawField, FIELDS, layoutLanes, type LaneBox } from "./lanes";
import { Plot } from "./Plot";
import { useCompact } from "./useCompact";

const VIEW: [number, number] = [0, 10];
const HOLD = 2.6;
const MOVE = 0.9;
const POSITIONS = (() => {
  const rng = mulberry32(5);
  return Array.from({ length: 24 }, () => uniform(rng, 0.4, 8.6));
})();

/** Where the window starts at animation time t. */
function windowStart(t: number) {
  const period = HOLD + MOVE;
  const k = Math.floor(t / period);
  const local = t - k * period;
  const a = POSITIONS[k % POSITIONS.length];
  const b = POSITIONS[(k + 1) % POSITIONS.length];
  return a + (b - a) * easeInOut((local - HOLD) / MOVE);
}

/** Station 3: `data.slice` crops every field; only touched fields are read. */
export function SliceFig() {
  const compact = useCompact();
  const draw = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, _h: number, t: number) => {
      const rec = recording();
      const narrow = w < 480;
      const labelW = narrow ? 86 : 112;
      const x0 = labelW;
      const x1 = w - 1;
      const [v0, v1] = VIEW;
      const sx = (s: number) => x0 + ((s - v0) / (v1 - v0)) * (x1 - x0);

      // The whole recording, compact.
      const top = layoutLanes(
        26,
        compact
          ? { spikes: 48, lfp: 20, cursor: 18, trials: 8 }
          : { spikes: 72, lfp: 24, cursor: 20, trials: 8 },
        compact ? 6 : 8,
      );
      top.forEach((lane, i) => {
        drawField(ctx, rec, lane, x0, x1, v0, v1, 0.5);
        text(ctx, FIELDS[i].name, 0, lane.y + lane.h / 2 + 4, INK.muted, 11);
      });
      const topEnd = top[3].y + top[3].h;
      timeAxis(ctx, x0, x1, topEnd + 8, v0, v1, narrow ? 2 : 1);

      // The window, and data.slice(a, b) above it.
      const a = windowStart(t);
      const b = a + 1;
      const wa = sx(a);
      const wb = sx(b);
      ctx.fillStyle = rgba(INK.text, 0.06);
      ctx.fillRect(wa, 18, wb - wa, topEnd - 18 + 4);
      top.forEach((lane) => {
        ctx.save();
        ctx.beginPath();
        ctx.rect(wa, lane.y - 1, wb - wa, lane.h + 2);
        ctx.clip();
        drawField(ctx, rec, lane, x0, x1, v0, v1, 1);
        ctx.restore();
      });
      dashedV(ctx, wa, 18, topEnd + 4, INK.text);
      dashedV(ctx, wb, 18, topEnd + 4, INK.text);
      const label = `data.slice(${a.toFixed(2)}, ${b.toFixed(2)})`;
      ctx.font = "500 11.5px 'IBM Plex Mono'";
      const lw = ctx.measureText(label).width;
      const lx = Math.max(x0, Math.min(x1 - lw, (wa + wb) / 2 - lw / 2));
      text(ctx, label, lx, 12, INK.text, 11.5, "left", 500);

      // Lines from the window down to the slice.
      const sliceTop = topEnd + (compact ? 54 : 64);
      ctx.strokeStyle = INK.hairStrong;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(wa, topEnd + 30);
      ctx.lineTo(x0, sliceTop - 8);
      ctx.moveTo(wb, topEnd + 30);
      ctx.lineTo(x1, sliceTop - 8);
      ctx.stroke();

      // The slice: timestamps relative to its start. Only spikes are read.
      const lanes = layoutLanes(
        sliceTop,
        compact
          ? { spikes: 96, lfp: 16, cursor: 16, trials: 16 }
          : { spikes: 120, lfp: 20, cursor: 20, trials: 18 },
        compact ? 7 : 9,
      );
      const recSlice = (lane: LaneBox) => {
        ctx.save();
        ctx.beginPath();
        ctx.rect(x0, lane.y - 1, x1 - x0, lane.h + 2);
        ctx.clip();
        drawField(ctx, rec, lane, x0, x1, a, b, 1, 1.5);
        ctx.restore();
      };
      lanes.forEach((lane, i) => {
        const info = FIELDS[i];
        if (lane.key === "spikes") {
          // faint unit rows under the ticks
          const pitch = Math.floor(lane.h / rec.numUnits);
          for (let u = 0; u < rec.numUnits; u++)
            hline(
              ctx,
              x0,
              x1,
              lane.y + u * pitch + pitch - 1,
              rgba(INK.text, 0.05),
            );
          recSlice(lane);
          text(ctx, info.name, 0, lane.y + 13, INK.text, 11.5);
          text(ctx, "read", 0, lane.y + 28, info.color, 10.5);
        } else {
          strokeBox(ctx, x0, lane.y, x1 - x0, lane.h, INK.hair, [3, 3]);
          text(ctx, info.name, 0, lane.y + lane.h / 2 + 4, INK.muted, 11);
          text(
            ctx,
            "not read",
            x0 + 8,
            lane.y + lane.h / 2 + 4,
            INK.faint,
            10.5,
          );
        }
      });
      const sliceEnd = lanes[3].y + lanes[3].h;
      timeAxis(ctx, x0, x1, sliceEnd + 8, 0, 1, 0.2, {
        decimals: 1,
        minor: 0.05,
      });

      // What was read, by index range.
      const i0 = lowerBound(rec.spikeTimes, a);
      const i1 = lowerBound(rec.spikeTimes, b);
      const ty = sliceEnd + 56;
      hline(ctx, 0, x1, ty - 18, INK.hair);
      const rows = [
        `spikes.timestamps[${i0}:${i1}]`,
        `spikes.unit_index[${i0}:${i1}]`,
      ];
      rows.forEach((r, k) => {
        text(ctx, r, 0, ty + k * 18, INK.text, 11.5);
        text(
          ctx,
          `${i1 - i0} values read`,
          x1,
          ty + k * 18,
          INK.muted,
          11,
          "right",
        );
      });
    },
    [compact],
  );

  return (
    <Plot
      height={compact ? 436 : 524}
      draw={draw}
      staticTime={0}
      label="A one-second window slides over a recording. data.slice crops every field to it; only the spike timestamps and unit indices inside the window are read from disk, the other fields are not read."
    />
  );
}
