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
 * Where a slide can rest: from `top` (its top under the nav) to `end` (its
 * bottom at the bottom of the screen). The two are equal when it fits.
 */
interface Rest {
  top: number;
  end: number;
}

/**
 * Slide-by-slide scrolling on laptops and up.
 *
 * One wheel or trackpad gesture moves at most one slide, in its direction,
 * once it has travelled a little. Everything else in the gesture (the rest of
 * a flick, its momentum, more wheel notches without a pause) is swallowed
 * until the input has been quiet for a moment. Page Up/Down, the arrow keys
 * and Space move one slide too. The footer below the last slide is one more
 * stop.
 *
 * A slide taller than the screen (a short browser window) scrolls normally
 * inside: a gesture moves on only once that slide's edge has been reached,
 * and only with a new gesture, so nothing is ever out of reach.
 *
 * Anything else that scrolls the page (the scrollbar, a link) settles on the
 * nearest place a slide can rest. Phones and reduced motion keep native
 * scrolling.
 */
export function useSectionSnap() {
  useEffect(() => {
    const enabled = window.matchMedia(ENABLED);

    let gliding = false;
    let glideTimer = 0;
    let lastWheel = -Infinity;
    let travel = 0; // this gesture's travel so far
    let moved = false; // this gesture has moved a slide
    let inside = false; // this gesture has scrolled inside a tall slide

    /** Where each slide can rest, measured now (so it follows resizes). */
    const rests = (): Rest[] => {
      const y = window.scrollY;
      const vh = window.innerHeight;
      const maxY = document.documentElement.scrollHeight - vh;
      const out: Rest[] = [];
      for (const el of document.querySelectorAll<HTMLElement>(SELECTOR)) {
        const margin = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
        const top = Math.round(y + el.getBoundingClientRect().top - margin);
        if (top > maxY + 1) break;
        const over = Math.max(0, el.offsetHeight + margin - vh);
        out.push({ top, end: Math.min(maxY, top + Math.round(over)) });
      }
      const last = out[out.length - 1];
      if (maxY > last.end + 2) out.push({ top: maxY, end: maxY });
      return out;
    };

    /** The slide the page is resting in (or scrolled into). */
    const current = (r: Rest[], y: number) => {
      let c = 0;
      for (let j = 0; j < r.length; j++) if (r[j].top <= y + 2) c = j;
      return c;
    };

    const glideTo = (top: number) => {
      if (Math.abs(top - window.scrollY) < 2) return;
      gliding = true;
      window.clearTimeout(glideTimer);
      glideTimer = window.setTimeout(() => (gliding = false), GLIDE_MAX_MS);
      window.scrollTo({ top, behavior: "smooth" });
    };

    /** Move one slide in `dir` (+1 down, -1 up). */
    const move = (dir: number) => {
      const r = rests();
      const y = window.scrollY;
      const c = current(r, y);
      if (dir > 0) {
        if (c + 1 < r.length) glideTo(r[c + 1].top);
      } else if (y > r[c].top + 2) {
        glideTo(r[c].top);
      } else if (c > 0) {
        // Arrive at the previous slide's bottom, as when scrolling up.
        glideTo(r[c - 1].end);
      }
    };

    /**
     * Scroll by `dy` inside the current slide if it is taller than the screen
     * and has room in that direction. Returns whether it did.
     */
    const scrollInside = (dy: number, smooth = false) => {
      const r = rests();
      const y = window.scrollY;
      const s = r[current(r, y)];
      const to =
        dy > 0
          ? y < s.end - 1
            ? Math.min(s.end, y + dy)
            : null
          : y > s.top + 1
            ? Math.max(s.top, y + dy)
            : null;
      if (to === null) return false;
      if (smooth) glideTo(to);
      else window.scrollTo({ top: to, behavior: "instant" });
      return true;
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
      if (now - lastWheel > QUIET_MS) {
        travel = 0;
        moved = false;
        inside = false;
      }
      lastWheel = now;
      if (moved || gliding) return; // the rest of this gesture, or momentum
      if (scrollInside(dy)) {
        inside = true;
        return;
      }
      // At a tall slide's edge, moving on takes a new gesture.
      if (inside) return;
      travel += dy;
      if (Math.abs(travel) >= THRESHOLD) {
        moved = true;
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
      if (gliding) return;
      const step = e.key.startsWith("Arrow") ? 80 : window.innerHeight * 0.8;
      if (!scrollInside(dir * step, true)) move(dir);
    };

    // Any other scroll that ends where no slide can rest settles on the
    // nearest place one can.
    const onScrollEnd = () => {
      if (gliding) {
        gliding = false;
        window.clearTimeout(glideTimer);
        return;
      }
      if (!enabled.matches) return;
      const r = rests();
      const y = window.scrollY;
      if (r.some((s) => y >= s.top - 2 && y <= s.end + 2)) return;
      let best = r[0].top;
      for (const s of r)
        for (const p of [s.top, s.end])
          if (Math.abs(p - y) < Math.abs(best - y)) best = p;
      glideTo(best);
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
