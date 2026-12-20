import { useCallback } from "react";
import { recording } from "../lib/world";
import { INK, text, timeAxis } from "./draw";
import { drawField, FIELDS, layoutLanes } from "./lanes";
import { Plot } from "./Plot";
import { useCompact } from "./useCompact";

const VIEW = 8; // seconds on screen
const SPEED = 0.5;

/** The hero's figure: the page's recording, compact, in its type colors. */
export function HeroFig() {
  const compact = useCompact();
  const draw = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, _h: number, t: number) => {
      const rec = recording();
      const narrow = w < 480;
      const labelW = narrow ? 128 : 150;
      const x0 = labelW;
      const x1 = w - 1;
      const t0 = (t * SPEED) % 50;
      const t1 = t0 + VIEW;
      const lanes = layoutLanes(
        2,
        compact
          ? { spikes: 24 * 2, lfp: 26, cursor: 22, trials: 9 }
          : { spikes: 24 * 3, lfp: 34, cursor: 28, trials: 10 },
        compact ? 9 : 12,
      );
      lanes.forEach((lane, i) => {
        drawField(ctx, rec, lane, x0, x1, t0, t1);
        const info = FIELDS[i];
        const mid = lane.y + lane.h / 2;
        if (compact) {
          // one line per lane: the name, in its type's color
          text(ctx, info.name, 0, mid + 4, info.color, 11, "left", 500);
        } else {
          text(ctx, info.name, 0, mid - 2, INK.text, 11.5, "left", 500);
          text(ctx, info.type, 0, mid + 11, info.color, 10);
        }
      });
      const last = lanes[lanes.length - 1];
      timeAxis(ctx, x0, x1, last.y + last.h + 10, t0, t1, narrow ? 2 : 1);
    },
    [compact],
  );
  return (
    <Plot
      height={compact ? 172 : 226}
      draw={draw}
      staticTime={6}
      label="A recording drawn on one time axis: a spike raster (IrregularTimeSeries), LFP and cursor velocity traces (RegularTimeSeries) and trial intervals (Interval). Synthetic data."
    />
  );
}
