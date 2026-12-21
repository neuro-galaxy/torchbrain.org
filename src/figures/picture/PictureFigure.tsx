// The first screen's picture, alive. The sampler keeps opening windows across
// the wall and the batch keeps filling; it runs only while on screen.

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
  stillSim,
  warmSim,
  type Geo,
  type Sim,
} from "./model";

/**
 * Height for wide screens: what is left of a screen under the figure's top,
 * measured from the top of `fitTo` (the section that owns the screen).
 */
function useFitHeight(
  ref: React.RefObject<HTMLElement | null>,
  fitTo: React.RefObject<HTMLElement | null> | undefined,
  reserve = 44,
) {
  const [h, setH] = useState(520);
  useEffect(() => {
    const measure = () => {
      const el = ref.current;
      if (!el) return;
      const top =
        el.getBoundingClientRect().top -
        (fitTo?.current?.getBoundingClientRect().top ?? 0);
      const fit = window.innerHeight - top - reserve;
      setH(Math.round(Math.min(640, Math.max(420, fit))));
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [ref, fitTo, reserve]);
  return h;
}

function PictureFigure({
  className = "",
  fitTo,
}: {
  className?: string;
  fitTo?: React.RefObject<HTMLElement | null>;
}) {
  const [sizeRef, width] = useElementWidth<HTMLDivElement>();
  const [viewRef, animate, reduced] = useShouldAnimate<HTMLDivElement>({
    threshold: 0.05,
  });
  const fitH = useFitHeight(sizeRef, fitTo);
  const geo = useMemo<Geo | null>(
    () => (width > 0 ? computeGeo(width, fitH) : null),
    [width, fitH],
  );

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const staticRef = useRef<HTMLCanvasElement | null>(null);
  const labelsRef = useRef<HTMLCanvasElement | null>(null);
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
    drawFrame(ctx, geo, sim, { labels: labelsRef.current ?? undefined });
  }, [geo]);

  useEffect(() => {
    if (!geo || !canvasRef.current) return;
    let cancelled = false;
    const build = () => {
      if (cancelled || !canvasRef.current) return;
      const layer = (kind: "base" | "labels") => {
        const c = document.createElement("canvas");
        const lctx = setupCanvas(c, geo.w, geo.h);
        if (lctx) drawStatic(lctx, geo, kind);
        return c;
      };
      staticRef.current = layer("base");
      labelsRef.current = layer("labels");
      ctxRef.current = setupCanvas(canvasRef.current, geo.w, geo.h);
      // Without motion: a designed still, not a frozen moment.
      simRef.current = reduced ? stillSim(geo) : warmSim(geo);
      paint();
    };
    document.fonts.ready.then(build);
    return () => {
      cancelled = true;
    };
  }, [geo, paint, reduced]);

  useAnimationFrame(
    (dt) => {
      if (!geo || !simRef.current) return;
      step(simRef.current, geo, dt);
      paint();
    },
    !!geo && animate && !reduced,
  );

  return (
    <div ref={viewRef} className={className}>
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

export default PictureFigure;
