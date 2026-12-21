// The multi-dataset figure, alive: the sampler keeps opening windows across
// the wall and the batch keeps filling and going to the model. It runs only
// while on screen; with reduced motion it shows a still, mid-batch.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  setupCanvas,
  useAnimationFrame,
  useElementWidth,
  useShouldAnimate,
} from "../../lib/hooks";
import {
  computeGeo,
  drawFrame,
  drawStatic,
  step,
  warmSim,
  type Geo,
  type Sim,
} from "./model";

/**
 * On laptops the figure takes what is left of the slide under its top:
 * `fitTo` is the slide, `reserve` the room kept below the figure.
 */
function useFitHeight(
  ref: React.RefObject<HTMLElement | null>,
  fitTo: React.RefObject<HTMLElement | null>,
  reserve: number,
) {
  const [h, setH] = useState(460);
  useEffect(() => {
    const measure = () => {
      const el = ref.current;
      const slide = fitTo.current?.closest("section") ?? fitTo.current;
      if (!el || !slide) return;
      const top =
        el.getBoundingClientRect().top - slide.getBoundingClientRect().top;
      const fit = window.innerHeight - 52 - top - reserve;
      setH(Math.round(Math.min(600, Math.max(420, fit))));
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [ref, fitTo, reserve]);
  return h;
}

function MultiFigure({
  fitTo,
  reserve = 72,
}: {
  fitTo: React.RefObject<HTMLElement | null>;
  reserve?: number;
}) {
  const [sizeRef, width] = useElementWidth<HTMLDivElement>();
  const [viewRef, animate, reduced] = useShouldAnimate<HTMLDivElement>({
    threshold: 0.05,
  });
  const fitH = useFitHeight(sizeRef, fitTo, reserve);
  const geo = useMemo<Geo | null>(
    () => (width > 0 ? computeGeo(width, fitH) : null),
    [width, fitH],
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
      // Start mid-stream, so the first frame (and the reduced-motion still)
      // already shows windows on the wall, crops in flight and a half batch.
      simRef.current = warmSim(geo);
      paint();
    };
    document.fonts.ready.then(build);
    return () => {
      cancelled = true;
    };
  }, [geo, paint]);

  useAnimationFrame(
    (dt) => {
      if (!geo || !simRef.current) return;
      step(simRef.current, geo, dt);
      paint();
    },
    !!geo && animate && !reduced,
  );

  return (
    <div ref={viewRef}>
      <div ref={sizeRef} className="w-full" style={{ height: geo?.h ?? fitH }}>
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

export default MultiFigure;
