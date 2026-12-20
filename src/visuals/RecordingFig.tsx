import { useCallback } from "react";
import { recording } from "../lib/world";
import { INK, hline, text, timeAxis } from "./draw";
import { drawField, drawFieldLabel, FIELDS, layoutLanes } from "./lanes";
import { Plot } from "./Plot";
import { useCompact } from "./useCompact";

const VIEW = 10; // seconds on screen
const SPAN = 48; // the view plays through [0, SPAN + VIEW], then restarts

/** Station 2: one recording as a `Data` object, played back in real time. */
export function RecordingFig() {
  const compact = useCompact();
  const draw = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, _h: number, t: number) => {
      const rec = recording();
      const narrow = w < 480;
      const labelW = narrow ? 112 : 158;
      const x0 = labelW;
      const x1 = w - 1;
      const t0 = t % SPAN;
      const t1 = t0 + VIEW;
      const lanes = layoutLanes(
        6,
        compact
          ? { spikes: 80, lfp: 42, cursor: 40, trials: 12 }
          : { spikes: 100, lfp: 54, cursor: 44, trials: 14 },
        compact ? 14 : 18,
      );
      lanes.forEach((lane, i) => {
        drawField(ctx, rec, lane, x0, x1, t0, t1);
        drawFieldLabel(ctx, FIELDS[i], lane, 0, false);
      });
      const last = lanes[lanes.length - 1];
      const axisY = last.y + last.h + 12;
      timeAxis(ctx, x0, x1, axisY, t0, t1, narrow ? 2 : 1);

      // units: an ArrayDict, with no time axis
      const uy = axisY + (compact ? 40 : 44);
      text(ctx, "units", 0, uy, INK.text, 12.5);
      text(ctx, "ArrayDict", 0, uy + 15, INK.arraydict, 10.5);
      text(ctx, "no time axis", 0, uy + 29, INK.muted, 10.5);
      const cols = [x0, x0 + (narrow ? 70 : 110)];
      text(ctx, "id", cols[0], uy, INK.muted, 10.5);
      text(ctx, "region", cols[1], uy, INK.muted, 10.5);
      hline(ctx, x0, Math.min(x1, x0 + 260), uy + 5, INK.hair);
      const rows = [
        ["u0", "M1"],
        ["u1", "PMd"],
      ];
      rows.forEach(([id, region], k) => {
        text(ctx, id, cols[0], uy + 20 + k * 14, INK.text, 11);
        text(ctx, region, cols[1], uy + 20 + k * 14, INK.text, 11);
      });
      text(ctx, "⋮", cols[0], uy + 20 + 2 * 14 - 2, INK.muted, 11);
    },
    [compact],
  );

  return (
    <Plot
      height={compact ? 336 : 392}
      draw={draw}
      staticTime={3}
      label="A recording as a Data object: a spike raster, two LFP channels, cursor velocity and trial intervals on one time axis, plus a units table."
    />
  );
}
