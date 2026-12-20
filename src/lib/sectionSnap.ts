import { useEffect } from "react";

/** Snap targets are elements with this attribute (the hero and each section). */
const SELECTOR = "[data-snap]";

/** A scroll smaller than this (a trackpad nudge) does not change slides. */
const NUDGE_PX = 80;

/** How long the wheel must be quiet before we decide where to settle. */
const QUIET_MS = 50;

const ENABLED =
  "(min-width: 768px) and (prefers-reduced-motion: no-preference)";

/**
 * Directional section snapping. Scrolling is never blocked: once a scroll
 * gesture has ended, we glide to the nearest section top in its direction.
 * A tiny nudge settles back where it was, and the footer rests freely.
 *
 * CSS `scroll-snap-type: y mandatory` snaps to the *nearest* target instead,
 * so a deliberate small scroll off a section bounces back, which feels broken.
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
        pending = window.setTimeout(decide, QUIET_MS);
      }
    };
    const onScrollEnd = () => {
      window.clearTimeout(pending);
      if (ours) {
        ours = false;
        restY = window.scrollY;
        return;
      }
      const wait = Math.max(0, QUIET_MS - (performance.now() - lastWheel));
      pending = window.setTimeout(decide, wait);
    };

    const decide = () => {
      pending = 0;
      const y = window.scrollY;
      const dy = y - restY;
      restY = y;
      if (!enabled.matches || Math.abs(dy) < 2) return;

      const els = [...document.querySelectorAll<HTMLElement>(SELECTOR)];
      // Where the page must be scrolled to for section j to sit under the nav.
      const snapAt = els.map(
        (el) =>
          y +
          el.getBoundingClientRect().top -
          (parseFloat(getComputedStyle(el).scrollMarginTop) || 0),
      );
      const last = els.length - 1;
      // Below the last section's top (the footer), the page rests freely.
      if (y > snapAt[last] + 2) return;

      // The section the gesture started from.
      const prevY = y - dy;
      let from = 0;
      for (let j = 0; j <= last; j++) if (snapAt[j] <= prevY + 2) from = j;

      // A small nudge inside a slide goes nowhere: settle back.
      if (Math.abs(dy) < NUDGE_PX && Math.abs(prevY - snapAt[from]) < 3) {
        glide(snapAt[from]);
        return;
      }

      // Otherwise go to the nearest section top in the direction of the scroll.
      const ahead = snapAt
        .map((at, j) => ({ at, j }))
        .filter(({ at }) => (dy > 0 ? at > prevY + 2 : at < prevY - 2));
      if (ahead.length === 0) return;
      ahead.sort((a, b) => Math.abs(a.at - y) - Math.abs(b.at - y));
      glide(ahead[0].at);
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
