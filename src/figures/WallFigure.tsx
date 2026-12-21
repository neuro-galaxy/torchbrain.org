// Multi-dataset training. A wall of recordings from five public datasets sits
// inside one NestedDataset. A sampler opens equal-length windows at random
// across the whole wall; each window's crop travels into the next free cell of
// a batch of 32, so spiking and trace samples end up side by side. A full
// batch pulses and goes on to the model, and new crops overwrite it.
// The drawing lives in ./wall/model.ts.

import { useCallback, useEffect, useMemo, useRef } from "react";
import {
  setupCanvas,
  useAnimationFrame,
  useElementWidth,
  useShouldAnimate,
} from "../lib/hooks";
import {
  computeGeo,
  drawFrame,
  drawStatic,
  step,
  stillSim,
  warmSim,
  type Geo,
  type Sim,
} from "./wall/model";

/** The wall's height on wide screens: tall enough for four bands a lane. */
const wideHeight = (w: number) =>
  Math.round(Math.min(610, Math.max(500, w * 0.52)));

function WallFigure() {
  const [sizeRef, width] = useElementWidth<HTMLDivElement>();
  const [viewRef, animate, reduced] = useShouldAnimate<HTMLDivElement>({
    threshold: 0.05,
  });
  const geo = useMemo<Geo | null>(
    () => (width > 0 ? computeGeo(width, wideHeight(width)) : null),
    [width],
  );

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const staticRef = useRef<HTMLCanvasElement | null>(null);
  const simRef = useRef<Sim | null>(null);

  const paint = useCallback(() => {
    const ctx = ctxRef.current;
    const layer = staticRef.current;
    const sim = simRef.current;
    if (!ctx || !layer || !sim || !geo) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.drawImage(layer, 0, 0);
    ctx.restore();
    drawFrame(ctx, geo, sim);
  }, [geo]);

  useEffect(() => {
    if (!geo || !canvasRef.current) return;
    let cancelled = false;
    const build = () => {
      if (cancelled || !canvasRef.current) return;
      const layer = document.createElement("canvas");
      const lctx = setupCanvas(layer, geo.w, geo.h);
      if (lctx) drawStatic(lctx, geo);
      staticRef.current = layer;
      ctxRef.current = setupCanvas(canvasRef.current, geo.w, geo.h);
      simRef.current = reduced ? stillSim(geo) : warmSim(geo);
      paint();
    };
    document.fonts.ready.then(build);
    return () => {
      cancelled = true;
    };
  }, [geo, paint, reduced]);

  useAnimationFrame((dt) => {
    if (!geo || !simRef.current) return;
    step(simRef.current, geo, dt);
    paint();
  }, !!geo && animate);

  return (
    <div ref={viewRef}>
      <div ref={sizeRef} className="w-full" style={{ height: geo?.h ?? 560 }}>
        <canvas ref={canvasRef} aria-hidden className="block" />
      </div>
      <p className="sr-only">
        An animation: five public datasets (three of spiking recordings, one of
        calcium imaging and one of iEEG) sit inside one NestedDataset. A sampler
        keeps opening one-second windows at random across all their recordings;
        each window's crop travels into a batch of 32, and each full batch goes
        on to the model.
      </p>
    </div>
  );
}

export default WallFigure;
