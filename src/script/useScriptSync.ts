import { useEffect, useRef } from "react";

/** What a station lights up in the pinned script. */
export interface Lighting {
  text: (key: string) => number; // 0..1, line strength
  rule: (key: string) => number; // 0..1, gutter rule
  // With no rule, show the top of the file or its end.
  align?: "top" | "end";
}

function smooth(x: number) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

/**
 * Ties the pinned script to the scroll position: the station nearest the
 * middle of the viewport lights its lines, and the code slides so those lines
 * sit mid-pane. Between two stations the state blends continuously, so it
 * works in both directions, on reload mid-page and without any animation.
 */
export function useScriptSync(lightings: Lighting[], navH: number) {
  const stations = useRef<(HTMLElement | null)[]>([]);
  const lines = useRef(new Map<string, HTMLDivElement>());
  const pane = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let centers: number[] = [];
    let targets: number[] = [];
    let frame = 0;
    let lastKey = "";

    const measure = () => {
      const p = pane.current;
      const code = inner.current;
      if (!p || !code || p.offsetParent === null) return false;
      centers = stations.current.map((el) => {
        if (!el) return 0;
        const r = el.getBoundingClientRect();
        return r.top + window.scrollY + r.height / 2;
      });
      const paneH = p.clientHeight;
      const codeH = code.scrollHeight;
      const maxT = Math.max(0, codeH - paneH);
      targets = lightings.map((l) => {
        let lo = Infinity;
        let hi = -Infinity;
        let last = 0;
        lines.current.forEach((el, key) => {
          last = Math.max(last, el.offsetTop + el.offsetHeight);
          if (l.rule(key) > 0) {
            lo = Math.min(lo, el.offsetTop);
            hi = Math.max(hi, el.offsetTop + el.offsetHeight);
          }
        });
        if (lo === Infinity)
          return l.align === "end"
            ? Math.max(0, Math.min(maxT, last + 40 - paneH))
            : 0;
        // Center the lit lines, a little above the middle of the pane.
        return Math.max(0, Math.min(maxT, (lo + hi) / 2 - paneH * 0.46));
      });
      return true;
    };

    const apply = () => {
      frame = 0;
      if (!centers.length && !measure()) return;
      if (pane.current?.offsetParent === null) return;
      const vh = window.innerHeight;
      const c = window.scrollY + navH + (vh - navH) / 2;
      let i = 0;
      let f = 0;
      if (c <= centers[0]) {
        i = 0;
      } else if (c >= centers[centers.length - 1]) {
        i = centers.length - 1;
      } else {
        while (i < centers.length - 2 && c >= centers[i + 1]) i++;
        const t = (c - centers[i]) / (centers[i + 1] - centers[i]);
        f = smooth((t - 0.3) / 0.4);
      }
      const j = Math.min(i + 1, lightings.length - 1);
      const key = `${i}:${f.toFixed(3)}`;
      if (key === lastKey) return;
      lastKey = key;
      const a = lightings[i];
      const b = lightings[j];
      lines.current.forEach((el, k) => {
        const lit = (1 - f) * a.text(k) + f * b.text(k);
        const rule = (1 - f) * a.rule(k) + f * b.rule(k);
        el.style.setProperty("--lit", lit.toFixed(3));
        el.style.setProperty("--rule", rule.toFixed(3));
      });
      const ty = (1 - f) * targets[i] + f * targets[j];
      if (inner.current)
        inner.current.style.transform = `translate3d(0, ${-ty.toFixed(1)}px, 0)`;
      const active = f < 0.5 ? i : j;
      document.documentElement.dataset.station = String(active);
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(apply);
    };
    const remeasure = () => {
      measure();
      lastKey = "";
      schedule();
    };

    remeasure();
    const ro = new ResizeObserver(remeasure);
    stations.current.forEach((el) => el && ro.observe(el));
    if (pane.current) ro.observe(pane.current);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", remeasure);
    document.fonts.ready.then(remeasure);
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", remeasure);
    };
  }, [lightings, navH]);

  return {
    stationRef: (i: number) => (el: HTMLElement | null) => {
      stations.current[i] = el;
    },
    registerLine: (key: string, el: HTMLDivElement | null) => {
      if (el) lines.current.set(key, el);
      else lines.current.delete(key);
    },
    pane,
    inner,
  };
}
