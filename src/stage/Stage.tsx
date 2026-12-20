import { useEffect, useRef } from "react";
import { usePageVisible, usePrefersReducedMotion } from "../lib/hooks";
import { drawFrame } from "./draw";
import { sceneAt } from "./scenes";
import { getWorld, hasWorld, type World } from "./world";

/** Scroll progress shared between the story (writer) and the stage (reader). */
export class Progress {
  target = 0;
  private listeners = new Set<() => void>();
  set(p: number) {
    if (p === this.target) return;
    this.target = p;
    this.listeners.forEach((l) => l());
  }
  subscribe(l: () => void) {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }
}

// Under reduced motion, ambient motion is frozen at this moment.
const STILL_TIME = 3.1;

/** The pinned canvas. Its picture is a function of scroll progress and time. */
function Stage({ progress, label }: { progress: Progress; label: string }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduced = usePrefersReducedMotion();
  const visible = usePageVisible();

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    // The synthetic data takes a moment to generate: do it after the first
    // paint, then fade the stage in once.
    let world: World | null = hasWorld() ? getWorld() : null;
    if (world) canvas.style.opacity = "1";

    let W = 0;
    let H = 0;
    let dpr = 1;
    let current = progress.target;
    let first = true;
    let inView = true;
    let frame = 0;
    let last = performance.now();
    const t0 = performance.now();

    const draw = (time: number) => {
      if (!W || !H || !world) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawFrame(ctx, world, sceneAt(current), { W, H, dpr, time });
    };

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      W = Math.round(rect.width);
      H = Math.round(rect.height);
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
    };

    const animate = !reduced && visible;

    const loop = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const diff = progress.target - current;
      if (first || Math.abs(diff) > 2.5) current = progress.target;
      else current += diff * (1 - Math.exp(-dt * 9));
      if (Math.abs(progress.target - current) < 1e-4) current = progress.target;
      first = false;
      draw((now - t0) / 1000);
      frame = inView ? requestAnimationFrame(loop) : 0;
    };

    const still = () => {
      current = progress.target;
      draw(STILL_TIME);
    };

    const start = () => {
      if (frame || !animate) return;
      last = performance.now();
      frame = requestAnimationFrame(loop);
    };

    const ro = new ResizeObserver(() => {
      resize();
      if (animate) draw((performance.now() - t0) / 1000);
      else still();
    });
    ro.observe(wrap);

    const io = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      if (inView) start();
    });
    io.observe(wrap);

    const unsub = progress.subscribe(() => {
      if (!animate) still();
    });

    resize();
    let prep = 0;
    let prepTimer = 0;
    if (!world) {
      prep = requestAnimationFrame(() => {
        prepTimer = window.setTimeout(() => {
          world = getWorld();
          canvas.style.opacity = "1";
          if (animate) draw((performance.now() - t0) / 1000);
          else still();
        }, 0);
      });
    }
    if (animate) start();
    else still();
    document.fonts?.ready.then(() => (animate ? undefined : still()));

    return () => {
      ro.disconnect();
      io.disconnect();
      unsub();
      cancelAnimationFrame(frame);
      cancelAnimationFrame(prep);
      clearTimeout(prepTimer);
    };
  }, [progress, reduced, visible]);

  return (
    <div ref={wrapRef} className="absolute inset-0">
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={label}
        className="block opacity-0 transition-opacity duration-500"
      />
    </div>
  );
}

export default Stage;
