import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type RefObject,
} from "react";

/** Whether the element is (or, with `once`, has been) in the viewport. */
export function useInView<T extends Element>({
  threshold = 0,
  rootMargin = "0px",
  once = false,
}: { threshold?: number; rootMargin?: string; once?: boolean } = {}): [
  RefObject<T | null>,
  boolean,
] {
  const ref = useRef<T | null>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          if (once) observer.disconnect();
        } else if (!once) {
          setInView(false);
        }
      },
      { threshold, rootMargin },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [threshold, rootMargin, once]);

  return [ref, inView];
}

function subscribeReducedMotion(cb: () => void) {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
}

function subscribeVisibility(cb: () => void) {
  document.addEventListener("visibilitychange", cb);
  return () => document.removeEventListener("visibilitychange", cb);
}

/** False while the browser tab is hidden. */
export function usePageVisible(): boolean {
  return useSyncExternalStore(
    subscribeVisibility,
    () => document.visibilityState === "visible",
    () => true,
  );
}

/** Animations should only run while on screen, in a visible tab. */
export function useShouldAnimate<T extends Element>(
  opts: { threshold?: number; rootMargin?: string } = {},
): [RefObject<T | null>, boolean, boolean] {
  const [ref, inView] = useInView<T>(opts);
  const visible = usePageVisible();
  const reduced = usePrefersReducedMotion();
  return [ref, inView && visible && !reduced, reduced];
}

/** Content-box width of an element, kept up to date. */
export function useElementWidth<T extends Element>(): [
  RefObject<T | null>,
  number,
] {
  const ref = useRef<T | null>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      setWidth(Math.round(entry.contentRect.width));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, width];
}

/** setInterval that always calls the latest callback. `delay = null` pauses. */
/** An element's content-box size, kept up to date. */
export function useElementSize<T extends Element>(): [
  RefObject<T | null>,
  { width: number; height: number },
] {
  const ref = useRef<T | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      const width = Math.round(entry.contentRect.width);
      const height = Math.round(entry.contentRect.height);
      setSize((s) =>
        s.width === width && s.height === height ? s : { width, height },
      );
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, size];
}

/**
 * Lets a section's main visual grow into the section's spare height.
 *
 * Put `outerRef` and `outerStyle` on the section's direct child that holds the
 * visual, and `visualRef` on the visual itself; both need `grow` (and every
 * element between them `flex grow flex-col`). The visual grows to at most
 * `maxFor(width)` px tall, while whatever surrounds it (borders, captions)
 * keeps its size. Any space left over stays centered by the section.
 */
export function useGrowingVisual<O extends HTMLElement, V extends HTMLElement>(
  maxFor: (width: number) => number,
) {
  const outerRef = useRef<O | null>(null);
  const [visualRef, size] = useElementSize<V>();
  const [outerMax, setOuterMax] = useState<number>();
  const max = maxFor(size.width);

  useLayoutEffect(() => {
    const outer = outerRef.current;
    const visual = visualRef.current;
    if (!outer || !visual) return;
    // What surrounds the visual doesn't grow, so the cap is that plus `max`.
    const around = outer.offsetHeight - visual.offsetHeight;
    setOuterMax(around + max);
  }, [visualRef, max, size.height]);

  return {
    outerRef,
    outerStyle: { maxHeight: outerMax } as const,
    visualRef,
    size,
  };
}

export function useInterval(callback: () => void, delay: number | null) {
  const saved = useRef(callback);
  useEffect(() => {
    saved.current = callback;
  }, [callback]);
  useEffect(() => {
    if (delay === null) return;
    const id = setInterval(() => saved.current(), delay);
    return () => clearInterval(id);
  }, [delay]);
}

/** Calls `callback(dtSeconds)` on every animation frame while `running`. */
export function useAnimationFrame(
  callback: (dt: number) => void,
  running: boolean,
) {
  const saved = useRef(callback);
  useEffect(() => {
    saved.current = callback;
  }, [callback]);
  useEffect(() => {
    if (!running) return;
    let frame = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      saved.current(dt);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [running]);
}

/** Size a canvas for the device pixel ratio, returning a scaled 2D context. */
export function setupCanvas(
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
): CanvasRenderingContext2D | null {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}
