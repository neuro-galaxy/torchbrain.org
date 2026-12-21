// A canvas sized to its column, redrawn every frame while on screen. Under
// reduced motion it shows one still at `stillT`.

import { useCallback, useEffect, useMemo, useRef } from "react";
import {
  setupCanvas,
  useAnimationFrame,
  useElementWidth,
  useShouldAnimate,
} from "../../lib/hooks";

export type Draw<L> = (
  ctx: CanvasRenderingContext2D,
  layout: L,
  t: number,
) => void;

function CanvasFigure<L extends { w: number; h: number }>({
  layout,
  draw,
  startT = 0,
  stillT = startT,
  label,
  className = "",
}: {
  layout: (w: number) => L;
  draw: Draw<L>;
  startT?: number;
  stillT?: number;
  label: string;
  className?: string;
}) {
  const [sizeRef, width] = useElementWidth<HTMLDivElement>();
  const [viewRef, animate, reduced] = useShouldAnimate<HTMLDivElement>({
    threshold: 0.1,
  });
  const L = useMemo(() => (width > 0 ? layout(width) : null), [width, layout]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const tRef = useRef(startT);

  const paint = useCallback(() => {
    const ctx = ctxRef.current;
    if (!ctx || !L) return;
    ctx.clearRect(0, 0, L.w, L.h);
    draw(ctx, L, reduced ? stillT : tRef.current);
  }, [L, draw, reduced, stillT]);

  useEffect(() => {
    if (!L || !canvasRef.current) return;
    let cancelled = false;
    document.fonts.ready.then(() => {
      if (cancelled || !canvasRef.current) return;
      ctxRef.current = setupCanvas(canvasRef.current, L.w, L.h);
      paint();
    });
    return () => {
      cancelled = true;
    };
  }, [L, paint]);

  useAnimationFrame(
    (dt) => {
      tRef.current += dt;
      paint();
    },
    !!L && animate && !reduced,
  );

  return (
    <div ref={viewRef} className={className}>
      <div ref={sizeRef} style={{ height: L?.h ?? 300 }}>
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={label}
          className="block"
        />
      </div>
    </div>
  );
}

export default CanvasFigure;
