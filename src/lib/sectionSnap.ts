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

    // A wheel gesture is often several notches, each with its own scrollend.
    // Decide only once the gesture has gone quiet.
    let pending = 0;
    let lastWheel = 0;
    const onWheel = () => {
      lastWheel = performance.now();
      // Push a pending decision back (a notch may not scroll at all, e.g. at
      // the bottom of the page, so it must not be dropped).
      if (pending) {
        window.clearTimeout(pending);
        pending = window.setTimeout(decide, 180);
      }
    };
    const onScrollEnd = () => {
      window.clearTimeout(pending);
      if (ours) {
        ours = false;
        restY = window.scrollY;
        return;
      }
      const wait = Math.max(0, 180 - (performance.now() - lastWheel));
      pending = window.setTimeout(decide, wait);
    };

    const decide = () => {
      pending = 0;
      const y = window.scrollY;
      const dy = y - restY;
      restY = y;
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
        // Scrolling up: go to the top of the section we were in, or to the
        // one before if we were already at its top. (From the footer, that is
        // the last section.)
        const prevY = y - dy;
        const snapAt = tops.map((top, k) => y + top - margins[k]);
        let k = -1;
        for (let j = 0; j < els.length; j++) if (snapAt[j] < prevY - 2) k = j;
        const fits = (j: number) => els[j].offsetHeight <= vh - margins[j] + 1;
        if (k >= 0 && fits(k) && snapAt[k] - y < vh * 0.5) {
          glide(snapAt[k]);
          return;
        }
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
    window.addEventListener("wheel", onWheel, { passive: true });
    if (hasScrollEnd) window.addEventListener("scrollend", onScrollEnd);
    else window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("scrollend", onScrollEnd);
      window.clearTimeout(pending);
      window.removeEventListener("scroll", onScroll);
      window.clearTimeout(timer);
    };
  }, []);
}
