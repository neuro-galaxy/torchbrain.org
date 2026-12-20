import { useEffect, useRef, useState } from "react";
import {
  setupCanvas,
  useAnimationFrame,
  useElementWidth,
  useShouldAnimate,
} from "../lib/hooks";

export type DrawFn = (
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number, // seconds of animation time
) => void;

/**
 * A canvas figure that fills its container's width. It animates only while on
 * screen (in a visible tab), and under reduced motion it draws `staticTime`.
 */
export function Plot({
  height,
  draw,
  staticTime = 0,
  label,
}: {
  height: number | ((w: number) => number);
  draw: DrawFn;
  staticTime?: number;
  label: string;
}) {
  const [wrapRef, width] = useElementWidth<HTMLDivElement>();
  const [viewRef, animate, reduced] = useShouldAnimate<HTMLDivElement>({
    threshold: 0.05,
  });
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const timeRef = useRef(staticTime);
  const [fontsReady, setFontsReady] = useState(false);
  const h = typeof height === "function" ? height(width) : height;

  useEffect(() => {
    let alive = true;
    document.fonts.ready.then(() => alive && setFontsReady(true));
    return () => {
      alive = false;
    };
  }, []);

  // Resize, and redraw when not animating.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || width === 0) return;
    ctxRef.current = setupCanvas(canvas, width, h);
    const ctx = ctxRef.current;
    if (!ctx) return;
    ctx.clearRect(0, 0, width, h);
    draw(ctx, width, h, reduced ? staticTime : timeRef.current);
  }, [width, h, draw, reduced, staticTime, fontsReady]);

  useAnimationFrame(
    (dt) => {
      const ctx = ctxRef.current;
      if (!ctx || width === 0) return;
      timeRef.current += dt;
      ctx.clearRect(0, 0, width, h);
      draw(ctx, width, h, timeRef.current);
    },
    animate && width > 0,
  );

  return (
    <div
      ref={(el) => {
        wrapRef.current = el;
        viewRef.current = el;
      }}
      className="plot"
      style={{ height: h || undefined }}
    >
      <canvas ref={canvasRef} role="img" aria-label={label} />
    </div>
  );
}
