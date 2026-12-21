import { useEffect } from "react";

/** Snap targets are elements with this attribute (the hero and each section). */
const SELECTOR = "[data-snap]";

/** Travel (px) a gesture needs before it changes slides. */
const THRESHOLD = 24;

/**
 * Input must be quiet this long before a new gesture can start. A trackpad
 * flick's momentum arrives as a stream of small events a few ms apart, so it
 * stays one gesture and moves one slide.
 */
const QUIET_MS = 160;

/** Longest a glide may take before we stop waiting for its scrollend. */
const GLIDE_MAX_MS = 1000;

const ENABLED =
  "(min-width: 768px) and (prefers-reduced-motion: no-preference)";

/**
 * Slide-by-slide scrolling on laptops and up.
 *
 * One wheel or trackpad gesture moves at most one slide, in its direction,
 * once it has travelled a little. Everything else in the gesture (the rest of
 * a flick, its momentum, more wheel notches without a pause) is swallowed
 * until the input has been quiet for a moment. Page Up/Down, the arrow keys
 * and Space move one slide too. The footer below the last slide is one more
 * stop. Anything else that scrolls the page (the scrollbar, a link) settles
 * on the nearest stop.
 *
 * Phones and reduced motion keep native scrolling.
 */
export function useSectionSnap() {
  useEffect(() => {
    const enabled = window.matchMedia(ENABLED);

    let gliding = false;
    let glideTimer = 0;
    let lastWheel = -Infinity;
    let travel = 0; // this gesture's travel so far
    let spent = false; // this gesture has moved a slide

    /** Scroll positions at which each slide sits under the nav, plus the end. */
    const stops = () => {
      const y = window.scrollY;
      const maxY = document.documentElement.scrollHeight - window.innerHeight;
      const tops = [...document.querySelectorAll<HTMLElement>(SELECTOR)].map(
        (el) =>
          Math.round(
            y +
              el.getBoundingClientRect().top -
              (parseFloat(getComputedStyle(el).scrollMarginTop) || 0),
          ),
      );
      const out = tops.filter((t) => t <= maxY + 1);
      if (maxY > out[out.length - 1] + 2) out.push(maxY);
      return out;
    };

    const nearestIndex = (s: number[], y: number) => {
      let best = 0;
      for (let j = 1; j < s.length; j++)
        if (Math.abs(s[j] - y) < Math.abs(s[best] - y)) best = j;
      return best;
    };

    const glideTo = (top: number) => {
      if (Math.abs(top - window.scrollY) < 2) return;
      gliding = true;
      window.clearTimeout(glideTimer);
      glideTimer = window.setTimeout(() => (gliding = false), GLIDE_MAX_MS);
      window.scrollTo({ top, behavior: "smooth" });
    };

    /** Move one slide in `dir` (+1 down, -1 up) from where the page is. */
    const move = (dir: number) => {
      const s = stops();
      const y = window.scrollY;
      // From between two stops, go to the next one in that direction.
      const ahead =
        dir > 0
          ? s.find((t) => t > y + 2)
          : [...s].reverse().find((t) => t < y - 2);
      if (ahead !== undefined) glideTo(ahead);
    };

    const onWheel = (e: WheelEvent) => {
      if (!enabled.matches || e.ctrlKey) return; // pinch zoom
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      e.preventDefault();
      const dy =
        e.deltaMode === 1
          ? e.deltaY * 16
          : e.deltaMode === 2
            ? e.deltaY * window.innerHeight
            : e.deltaY;
      const now = performance.now();
      const fresh = now - lastWheel > QUIET_MS;
      lastWheel = now;
      if (fresh) {
        travel = 0;
        spent = false;
      }
      if (spent || gliding) return; // the rest of this gesture, or momentum
      travel += dy;
      if (Math.abs(travel) >= THRESHOLD) {
        spent = true;
        move(Math.sign(travel));
      }
    };

    const onKey = (e: KeyboardEvent) => {
      if (!enabled.matches || e.defaultPrevented) return;
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const t = e.target as HTMLElement | null;
      if (
        t &&
        (t.isContentEditable ||
          ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName) ||
          t.getAttribute("role") === "slider")
      )
        return;
      let dir = 0;
      if (e.key === "PageDown" || e.key === "ArrowDown") dir = 1;
      else if (e.key === "PageUp" || e.key === "ArrowUp") dir = -1;
      else if (e.key === " ") dir = e.shiftKey ? -1 : 1;
      if (!dir) return;
      e.preventDefault();
      if (!gliding) move(dir);
    };

    // Any other scroll that ends between stops settles on the nearest one.
    const onScrollEnd = () => {
      if (gliding) {
        gliding = false;
        window.clearTimeout(glideTimer);
        return;
      }
      if (!enabled.matches) return;
      const s = stops();
      const y = window.scrollY;
      const j = nearestIndex(s, y);
      if (Math.abs(s[j] - y) > 2) glideTo(s[j]);
    };

    // Browsers without scrollend: treat 150 ms without scrolling as the end.
    let scrollTimer = 0;
    const onScroll = () => {
      window.clearTimeout(scrollTimer);
      scrollTimer = window.setTimeout(onScrollEnd, 150);
    };
    const hasScrollEnd = "onscrollend" in window;

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKey);
    if (hasScrollEnd) window.addEventListener("scrollend", onScrollEnd);
    else window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scrollend", onScrollEnd);
      window.removeEventListener("scroll", onScroll);
      window.clearTimeout(glideTimer);
      window.clearTimeout(scrollTimer);
    };
  }, []);
}
