import { useEffect } from "react";

const ENABLED =
  "(min-width: 1024px) and (prefers-reduced-motion: no-preference)";

/** How far past a resting point a scroll must go before we glide onward. */
const NUDGE = 0.12;

/**
 * Directional snapping between stations, so the page comes to rest with one
 * station's text, figure and lines together. Scrolling is never blocked: when
 * a scroll ends between two resting points, we glide on in the direction of
 * the scroll (or back, if it barely moved). Inside a station taller than the
 * screen, nothing happens.
 */
export function useStationSnap(navH: number) {
  useEffect(() => {
    const enabled = window.matchMedia(ENABLED);
    let restY = window.scrollY;
    let ours = false;

    const onScrollEnd = () => {
      const y = window.scrollY;
      const dy = y - restY;
      restY = y;
      if (ours) {
        ours = false;
        return;
      }
      if (!enabled.matches || Math.abs(dy) < 2) return;

      const vh = window.innerHeight;
      const maxY = document.documentElement.scrollHeight - vh;
      // Resting points, and ranges where scrolling stays free.
      const stops: number[] = [];
      const free: [number, number][] = [];
      document.querySelectorAll<HTMLElement>(".station").forEach((el) => {
        const r = el.getBoundingClientRect();
        const top = r.top + y;
        if (r.height <= vh - navH + 1) {
          stops.push(top + r.height / 2 - navH - (vh - navH) / 2);
        } else {
          const a = top - navH;
          const b = top + r.height - vh;
          stops.push(a, b);
          free.push([a, b]);
        }
      });
      const pts = stops.map((s) => Math.max(0, Math.min(maxY, s)));
      if (free.some(([a, b]) => y >= a - 1 && y <= b + 1)) return;
      const next = pts.findIndex((p) => p > y + 1);
      if (next <= 0) return; // above the first stop, or past the last one
      const a = pts[next - 1];
      const b = pts[next];
      const t = (y - a) / (b - a);
      const target = dy > 0 ? (t > NUDGE ? b : a) : t < 1 - NUDGE ? a : b;
      if (Math.abs(target - y) < 2) return;
      ours = true;
      window.scrollTo({ top: Math.round(target), behavior: "smooth" });
    };

    let fallback = 0;
    const onScroll = () => {
      window.clearTimeout(fallback);
      fallback = window.setTimeout(onScrollEnd, 160);
    };
    const hasScrollEnd = "onscrollend" in window;
    if (hasScrollEnd) window.addEventListener("scrollend", onScrollEnd);
    else window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scrollend", onScrollEnd);
      window.removeEventListener("scroll", onScroll);
      window.clearTimeout(fallback);
    };
  }, [navH]);
}
