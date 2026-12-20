import { useCallback } from "react";
import { recording } from "../lib/world";
import { INK, hline, text, timeAxis } from "./draw";
import { drawField, drawFieldLabel, FIELDS, layoutLanes } from "./lanes";
import { Plot } from "./Plot";
import { useCompact } from "./useCompact";

const VIEW = 6; // seconds on screen
const SPEED = 0.5; // playback speed
const SPAN = 50; // the view plays through [0, SPAN + VIEW], then restarts

/** Lane heights; the raster is 24 units on an integer pitch. */
function heights(compact: boolean, narrow: boolean) {
  if (narrow) return { spikes: 24 * 4, lfp: 48, cursor: 40, trials: 14 };
  if (compact) return { spikes: 24 * 4, lfp: 44, cursor: 38, trials: 14 };
  return { spikes: 24 * 5, lfp: 56, cursor: 46, trials: 16 };
}

/** Station 2: one recording as a `Data` object, played back. */
export function RecordingFig() {
  const compact = useCompact();
  const draw = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, _h: number, t: number) => {
      const rec = recording();
      const narrow = w < 480;
      const labelW = narrow ? 132 : 172;
      const x0 = labelW;
      const x1 = w - 1;
      const t0 = (t * SPEED) % SPAN;
      const t1 = t0 + VIEW;
      const gap = compact || narrow ? 18 : 20;
      const lanes = layoutLanes(4, heights(compact, narrow), gap);
      lanes.forEach((lane, i) => {
        drawField(ctx, rec, lane, x0, x1, t0, t1);
        drawFieldLabel(ctx, FIELDS[i], lane, 0, false);
      });
      const last = lanes[lanes.length - 1];
      const axisY = last.y + last.h + 14;
      timeAxis(ctx, x0, x1, axisY, t0, t1, narrow ? 2 : 1, {
        minor: narrow ? 0.5 : 0.25,
      });

      // units: an ArrayDict, with no time axis
      const uy = axisY + (compact ? 50 : 58);
      hline(ctx, 0, x1, uy - 20, INK.hair);
      drawFieldLabel(
        ctx,
        {
          key: "trials",
          name: "units",
          type: "ArrayDict",
          detail: "no time axis",
          color: INK.arraydict,
        },
        { key: "trials", y: uy - 10, h: 40 },
        0,
      );
      const cols = [x0, x0 + (narrow ? 64 : 96)];
      const head = ["id", "region"];
      head.forEach((s, k) => text(ctx, s, cols[k], uy, INK.muted, 10.5));
      const rows = [
        ["u0", "M1"],
        ["u1", "PMd"],
        ["u2", "M1"],
      ];
      rows.forEach((r, k) => {
        text(ctx, r[0], cols[0], uy + 15 + k * 14, INK.text, 11);
        text(ctx, r[1], cols[1], uy + 15 + k * 14, INK.text, 11);
      });
      text(ctx, "…  24 rows", cols[0], uy + 15 + 3 * 14, INK.muted, 11);
    },
    [compact],
  );

  return (
    <Plot
      height={(w) => (w < 480 ? 400 : compact ? 386 : 442)}
      draw={draw}
      staticTime={6}
      label="A recording as a Data object: a raster of 24 units, two LFP channels, cursor velocity and trial intervals on one time axis, plus a units table."
    />
  );
}
