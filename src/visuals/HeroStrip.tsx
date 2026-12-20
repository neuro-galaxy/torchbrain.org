import { useCallback } from "react";
import { RECORDING_ID, recording } from "../lib/world";
import { INK, text } from "./draw";
import { drawRaster } from "./lanes";
import { Plot } from "./Plot";

const VIEW = 8; // seconds on screen
const SPEED = 0.5;

/** A thin strip of the station 2 raster, so the first screen shows data. */
export function HeroStrip() {
  const draw = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, _h: number, t: number) => {
      const rec = recording();
      const t0 = (t * SPEED) % 50;
      const sx = (s: number) => ((s - t0) / VIEW) * (w - 1);
      text(ctx, RECORDING_ID, 0, 11, INK.muted, 11);
      text(ctx, "spikes", w - 1, 11, INK.irregular, 11, "right");
      drawRaster(
        ctx,
        rec,
        { key: "spikes", y: 20, h: rec.numUnits * 2 },
        sx,
        t0,
        t0 + VIEW,
        0.9,
      );
    },
    [],
  );
  return (
    <Plot
      height={20 + 48 + 2}
      draw={draw}
      staticTime={6}
      label="A spike raster from a synthetic recording, scrolling slowly."
    />
  );
}
