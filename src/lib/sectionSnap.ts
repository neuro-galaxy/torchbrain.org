import { useEffect } from "react";

/** Snap targets are elements with this attribute (the hero and each section). */
const SELECTOR = "[data-snap]";

/**
 * How far up the screen a section's top must have come (as a fraction of the
 * viewport height) before we glide down to it, and vice versa when scrolling up.
 */
const REACH = 0.4;

const ENABLED =
  "(min-width: 768px) and (prefers-reduced-motion: no-preference)";

/**
 * Directional section snapping. Scrolling is never blocked: when it stops with
 * a section boundary on screen, we glide to the next section in the direction
 * of the scroll. Inside sections taller than the screen, nothing happens.
 *
 * CSS `scroll-snap-type: y mandatory` snaps to the *nearest* target instead,
 * so a small scroll off a section bounces back, which feels broken.
 */
export function useSectionSnap() {
  useEffect(() => {
    const enabled = window.matchMedia(ENABLED);
    let restY = window.scrollY;
    let ours = false; // the scroll that just ended was our own glide
    let timer = 0;

    const glide = (top: number) => {
      const maxY = document.documentElement.scrollHeight - window.innerHeight;
      top = Math.max(0, Math.min(maxY, Math.round(top)));
      if (Math.abs(top - window.scrollY) < 2) return;
      ours = true;
      window.scrollTo({ top, behavior: "smooth" });
    };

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
      const els = [...document.querySelectorAll<HTMLElement>(SELECTOR)];
      // Section i starts at screen y `tops[i]`; snapping to it puts it at `margins[i]`
      // (its scroll-margin-top, which leaves room for the nav bar).
      const tops = els.map((el) => el.getBoundingClientRect().top);
      const margins = els.map(
        (el) => parseFloat(getComputedStyle(el).scrollMarginTop) || 0,
      );
      // Boundaries on screen: a section whose top is below its snap line but above the fold.
      const visible = tops
        .map((_, i) => i)
        .filter((i) => i > 0 && tops[i] - margins[i] > 2 && tops[i] < vh);
      if (visible.length === 0) return;

      if (dy > 0) {
        const i = visible[0];
        const prevFits = tops[i] - tops[i - 1] <= vh + 1;
        if (tops[i] < (1 - REACH) * vh || prevFits) {
          glide(y + tops[i] - margins[i]);
        }
      } else {
        const i = visible[visible.length - 1];
        const prevFits = tops[i] - tops[i - 1] <= vh + 1;
        if (prevFits) {
          glide(y + tops[i - 1] - margins[i - 1]);
        } else if (tops[i] > REACH * vh) {
          // Show the end of the section above, with its bottom at the fold.
          glide(y + tops[i] - vh);
        }
      }
    };

    const hasScrollEnd = "onscrollend" in window;
    const onScroll = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(onScrollEnd, 150);
    };
    if (hasScrollEnd) window.addEventListener("scrollend", onScrollEnd);
    else window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scrollend", onScrollEnd);
      window.removeEventListener("scroll", onScroll);
      window.clearTimeout(timer);
    };
  }, []);
}
