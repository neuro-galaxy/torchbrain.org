import { useCallback } from "react";
import { lowerBound } from "../lib/synth";
import { LANES, type Lane } from "../lib/world";
import { INK, rgba, snap, strokeBox, text, timeAxis } from "./draw";
import { Plot } from "./Plot";
import { epochCached } from "./shared";
import { useCompact } from "./useCompact";

const RATE = 4; // windows per second
const PAUSE = 2.5; // seconds between epochs
const T_MAX = 72;

/** A calm raster: 8 unit rows on a 3px pitch, crisp 1px ticks. */
function drawSpikeStrip(
  ctx: CanvasRenderingContext2D,
  lane: Lane,
  sx: (t: number) => number,
  y: number,
) {
  const d = Math.min(2, window.devicePixelRatio || 1);
  ctx.fillStyle = rgba(INK.irregular, 0.24);
  for (let r = 0; r < 8; r++) {
    const s = lane.spikes[r];
    const n = lowerBound(s, lane.duration);
    for (let i = 0; i < n; i++)
      ctx.fillRect(Math.round(sx(s[i]) * d) / d, y + r * 3, 1 / d, 2);
  }
}

/** Station 5: the sampler emits DatasetIndex windows from train intervals. */
export function SamplerFig() {
  const compact = useCompact();
  const draw = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, _h: number, t: number) => {
      const lanes = LANES();
      const narrow = w < 480;
      const x0 = 0;
      const x1 = w - 1;
      const sx = (s: number) => x0 + (s / T_MAX) * (x1 - x0);

      // Which epoch, and how many windows of it have been emitted so far.
      let e = 0;
      let rem = t;
      for (;;) {
        const len = epochCached(e).length / RATE + PAUSE;
        if (rem < len) break;
        rem -= len;
        e++;
      }
      const windows = epochCached(e);
      const n = Math.min(windows.length, Math.floor(rem * RATE) + 1);

      // Legend
      const legend: [string, string][] = [
        ["train", INK.interval],
        ["valid", INK.faint],
        ["test", INK.faint],
      ];
      let lx = 0;
      legend.forEach(([name, color], k) => {
        if (k === 0) {
          ctx.fillStyle = rgba(INK.interval, 0.3);
          ctx.fillRect(lx, 4, 14, 7);
          strokeBox(ctx, lx, 4, 14, 7, INK.interval);
        } else {
          strokeBox(ctx, lx, 4, 14, 7, color);
        }
        text(ctx, name, lx + 20, 12, INK.muted, 11);
        lx += 20 + name.length * 7 + 22;
      });
      text(
        ctx,
        narrow
          ? `${n} / ${windows.length}`
          : `epoch ${e + 1} · ${n} / ${windows.length} windows`,
        x1,
        12,
        INK.muted,
        11,
        "right",
      );

      const LANE_H = compact ? 66 : 74;
      const y0 = 40;
      lanes.forEach((lane, i) => {
        const y = y0 + i * LANE_H;
        const current = windows[n - 1]?.lane === i;
        text(ctx, lane.id, 0, y, current ? INK.text : INK.muted, 11.5);
        const sy = Math.round(y + 8);
        const sh = 24;
        drawSpikeStrip(ctx, lane, sx, sy);
        const by = sy + sh + 4;
        const bh = 8;
        for (const iv of lane.train) {
          ctx.fillStyle = rgba(INK.interval, 0.22);
          ctx.fillRect(
            snap(sx(iv.start)),
            by,
            snap(sx(iv.end) - sx(iv.start)),
            bh,
          );
          strokeBox(
            ctx,
            sx(iv.start),
            by,
            sx(iv.end) - sx(iv.start),
            bh,
            rgba(INK.interval, 0.85),
          );
        }
        for (const iv of [...lane.valid, ...lane.test]) {
          strokeBox(
            ctx,
            sx(iv.start),
            by,
            sx(iv.end) - sx(iv.start),
            bh,
            INK.faint,
          );
        }
        // Emitted windows on this lane.
        for (let k = 0; k < n; k++) {
          const win = windows[k];
          if (win.lane !== i) continue;
          const newest = k === n - 1;
          const a = sx(win.start);
          const b = sx(win.end);
          const top = sy - 3;
          const hh = by + bh + 3 - top;
          ctx.fillStyle = newest ? rgba(INK.text, 0.45) : rgba(INK.text, 0.1);
          ctx.fillRect(snap(a), top, snap(b) - snap(a), hh);
          strokeBox(ctx, a, top, b - a, hh, rgba(INK.text, newest ? 1 : 0.55));
        }
      });
      const axisY = y0 + 3 * LANE_H - 18;
      timeAxis(ctx, x0, x1, axisY, 0, T_MAX, narrow ? 20 : 10);

      // What the sampler yields.
      const ly = axisY + 52;
      text(
        ctx,
        narrow
          ? "yields DatasetIndex(recording_id, start, end)"
          : "sampler yields DatasetIndex(recording_id, start, end)",
        0,
        ly,
        INK.muted,
        11,
      );
      for (let r = 0; r < (compact ? 4 : 5); r++) {
        const k = n - 1 - r;
        if (k < 0) break;
        const win = windows[k];
        const id = lanes[win.lane].id;
        const s = `${narrow ? "" : "DatasetIndex"}("${id}", ${win.start.toFixed(2)}, ${win.end.toFixed(2)})`;
        const yy = ly + 22 + r * 18;
        if (r === 0) {
          // the newest window, marked as it is drawn on its lane
          ctx.fillStyle = rgba(INK.text, 0.08);
          ctx.fillRect(0, yy - 13, x1, 18);
          ctx.fillStyle = rgba(INK.text, 0.45);
          ctx.fillRect(4, yy - 9, 8, 10);
          strokeBox(ctx, 4, yy - 9, 8, 10, INK.text);
        } else {
          strokeBox(ctx, 4, yy - 9, 8, 10, rgba(INK.text, 0.35));
        }
        text(
          ctx,
          s,
          20,
          yy,
          rgba(INK.text, r === 0 ? 1 : 0.6 - r * 0.1),
          narrow ? 10 : 11.5,
        );
      }
    },
    [compact],
  );

  return (
    <Plot
      height={compact ? 352 : 410}
      draw={draw}
      staticTime={9.3}
      label="Three recordings, one from each dataset, with their train, valid and test intervals. One-second windows are drawn from the train intervals in shuffled order, and each is listed as a DatasetIndex with its recording id, start and end."
    />
  );
}
