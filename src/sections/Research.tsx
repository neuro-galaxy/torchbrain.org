import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from "react";
import { Reveal, Section } from "../components/Section";
import { BRAINSET_GROUPS, NUM_BRAINSETS, PAPERS } from "../lib/content";
import {
  useAnimationFrame,
  useInView,
  usePrefersReducedMotion,
  useShouldAnimate,
} from "../lib/hooks";

const TAG_COLORS: Record<string, string> = {
  Decoding: "#7dd3fc",
  "Self-supervised": "#c4b5fd",
  "Real-time decoding": "#6ee7b7",
  "Behavioral pretraining": "#fdba74",
  Multimodal: "#f9a8d4",
  Benchmark: "#fcd34d",
};

const STATS = [
  { value: NUM_BRAINSETS, label: "public brainsets" },
  { value: BRAINSET_GROUPS.length, label: "recording modalities" },
  { value: PAPERS.length, label: "papers and preprints" },
  { value: 3, label: "benchmarks built in" },
];

function CountUp({ value }: { value: number }) {
  const [ref, inView] = useInView<HTMLSpanElement>({
    once: true,
    threshold: 0.6,
  });
  const reduced = usePrefersReducedMotion();
  const [shown, setShown] = useState(0);

  useEffect(() => {
    if (!inView) return;
    let frame = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / 1200);
      setShown(Math.round(value * (1 - Math.pow(1 - p, 3))));
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [inView, value]);

  return (
    <span ref={ref} className="tabular-nums">
      {reduced ? value : shown}
    </span>
  );
}

/** The stats as one row of big gradient numbers, each over a short label. */
function Stats() {
  return (
    <div className="grid grid-cols-4">
      {STATS.map((s, i) => (
        <Reveal
          key={s.label}
          delay={i * 80}
          className={i > 0 ? "border-l border-white/10 pl-3 sm:pl-6" : ""}
        >
          <div className="bg-[linear-gradient(135deg,#fde68a,#fb923c_55%,#ef4444)] bg-clip-text text-3xl/none font-extrabold text-transparent sm:text-5xl/none">
            <CountUp value={s.value} />
          </div>
          <div className="mt-1.5 text-xs/tight text-balance text-gray-400 sm:mt-2 sm:text-sm">
            {s.label}
          </div>
        </Reveal>
      ))}
    </div>
  );
}

/** How much taller than their content the cards may grow, into spare height. */
const MAX_GROWTH = 1.1;

/**
 * Fits the rail to the section's spare height: two rows of cards where two fit
 * (tall screens), one row otherwise, with cards a bit taller than their
 * content. Returns the number of rows and the max height of `outerRef`.
 *
 * It measures the rest of the section and the cards' content, never the space
 * the rail itself takes, so its result can't feed back into what it measures.
 */
function useRailFit(
  outerRef: RefObject<HTMLDivElement | null>,
  railRef: RefObject<HTMLUListElement | null>,
) {
  const [fit, setFit] = useState<{ rows: number; maxHeight?: number }>({
    rows: 1,
  });

  useEffect(() => {
    const outer = outerRef.current;
    const rail = railRef.current;
    const column = outer?.parentElement;
    const section = column?.parentElement;
    if (!outer || !rail || !column || !section) return;
    const px = (v: string) => parseFloat(v) || 0;

    const measure = () => {
      // The section's column, as tall as the screen allows.
      const s = getComputedStyle(section);
      let space = px(s.minHeight) - px(s.paddingTop) - px(s.paddingBottom);
      // Minus the header, the stats, the gaps and the rail's controls.
      const items = [...column.children] as HTMLElement[];
      for (const el of items) if (el !== outer) space -= el.offsetHeight;
      space -= px(getComputedStyle(column).rowGap) * (items.length - 1);
      const controls = outer.offsetHeight - rail.offsetHeight;
      space -= controls;

      // The tallest card's content: its two blocks, padding and border.
      let card = 0;
      for (const a of rail.querySelectorAll("a")) {
        const c = getComputedStyle(a);
        let h = a.offsetHeight - a.clientHeight;
        h += px(c.paddingTop) + px(c.paddingBottom);
        for (const block of a.children)
          h += (block as HTMLElement).offsetHeight;
        card = Math.max(card, h);
      }
      if (card === 0) return;

      const gap = px(getComputedStyle(rail).rowGap);
      const rows = space >= 2 * card + gap ? 2 : 1;
      const maxHeight = Math.round(
        rows * card * MAX_GROWTH + (rows - 1) * gap + controls,
      );
      setFit((f) =>
        f.rows === rows && f.maxHeight === maxHeight ? f : { rows, maxHeight },
      );
    };

    const observer = new ResizeObserver(measure);
    for (const el of column.children) observer.observe(el);
    for (const a of rail.querySelectorAll("a"))
      for (const block of a.children) observer.observe(block);
    return () => observer.disconnect();
  }, [outerRef, railRef]);

  return fit;
}

// The papers are rendered three times over, and the rail stays within the
// middle copy (jumping by one copy's width when it leaves it), so it loops
// endlessly both ways without a visible seam.
const COPIES = 3;
const SPEED = 30; // px per second, while the rail sweeps on its own
const IDLE_MS = 3000; // how long it waits after you touch, scroll or click it

/**
 * All papers, as one endless horizontal rail that sweeps slowly on its own.
 * It pauses while you hover, focus, swipe, scroll or use the arrows, and
 * doesn't move on its own with reduced motion.
 */
function PaperRail() {
  const id = useId();
  const outerRef = useRef<HTMLDivElement | null>(null);
  const railRef = useRef<HTMLUListElement | null>(null);
  const barRefs = useRef<(HTMLDivElement | null)[]>([]);
  const fit = useRailFit(outerRef, railRef);
  const [viewRef, animate, reduced] = useShouldAnimate<HTMLUListElement>({
    threshold: 0.3,
  });
  const pos = useRef(0); // the rail's scroll position, unrounded
  const phase = useRef(0); // how far into a copy it is, in [0, 1)
  const hold = useRef({ hover: false, focus: false, until: 0 });

  /** The width of one copy of the papers. */
  const loopWidth = useCallback(() => {
    const el = railRef.current;
    if (!el || el.children.length <= PAPERS.length) return 0;
    const items = el.children as HTMLCollectionOf<HTMLElement>;
    return items[PAPERS.length].offsetLeft - items[0].offsetLeft;
  }, []);

  /** Draws the progress bar: where in the loop the rail is, and how much shows. */
  const paint = useCallback((x: number, w: number) => {
    const el = railRef.current;
    if (!el || w === 0) return;
    phase.current = ((((x - w) % w) + w) % w) / w;
    const size = Math.min(1, el.clientWidth / w);
    const [a, b] = barRefs.current;
    // When the visible part wraps around the loop's end, draw it in two parts.
    if (a) {
      a.style.left = `${phase.current * 100}%`;
      a.style.width = `${Math.min(size, 1 - phase.current) * 100}%`;
    }
    if (b) b.style.width = `${Math.max(0, phase.current + size - 1) * 100}%`;
  }, []);

  /** Moves the rail to `x`, wrapped into the middle copy. */
  const scrollTo = useCallback(
    (x: number) => {
      const el = railRef.current;
      const w = loopWidth();
      if (!el || w === 0) return;
      if (x < w / 2) x += w;
      if (x >= (3 * w) / 2) x -= w;
      pos.current = x;
      el.scrollLeft = x;
      paint(x, w);
    },
    [loopWidth, paint],
  );

  // Start in the middle copy, and keep the same place in the loop on resize.
  useLayoutEffect(() => {
    const el = railRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() =>
      scrollTo(loopWidth() * (1 + phase.current)),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [loopWidth, scrollTo]);

  const held = () =>
    hold.current.hover ||
    hold.current.focus ||
    performance.now() < hold.current.until;
  const touch = () => {
    hold.current.until = performance.now() + IDLE_MS;
  };

  useAnimationFrame(
    useCallback(
      (dt: number) => {
        const el = railRef.current;
        if (!el) return;
        // While held, follow wherever the user scrolled it to.
        if (held()) pos.current = el.scrollLeft;
        else scrollTo(pos.current + SPEED * dt);
      },
      [scrollTo],
    ),
    animate,
  );

  const onScroll = () => {
    const el = railRef.current;
    const w = loopWidth();
    if (!el || w === 0) return;
    // Wrap a user's scroll only near the ends, so a fling isn't cut short.
    if (el.scrollLeft < w / 4 || el.scrollLeft > (7 * w) / 4)
      scrollTo(el.scrollLeft);
    else paint(el.scrollLeft, w);
  };

  /** Scrolls by as many columns of cards as are fully in view. */
  const page = (dir: 1 | -1) => {
    const el = railRef.current;
    if (!el) return;
    touch();
    const items = [...el.children] as HTMLElement[];
    const next = items.find((li) => li.offsetLeft > items[0].offsetLeft);
    const step = next ? next.offsetLeft - items[0].offsetLeft : el.clientWidth;
    const n = Math.max(1, Math.floor(el.clientWidth / step));
    el.scrollBy({
      left: dir * n * step,
      behavior: reduced ? "auto" : "smooth",
    });
  };

  // Fade both edges evenly: cards keep sliding in and out on both sides.
  const mask =
    "linear-gradient(90deg, transparent, #000 var(--fade), #000 calc(100% - var(--fade)), transparent)";

  const button =
    "flex size-11 items-center justify-center rounded-md border border-white/10 bg-white/5 text-sm text-gray-200 transition hover:bg-white/10 lg:size-9";

  return (
    <div
      ref={outerRef}
      className="flex min-h-min grow flex-col"
      style={{ maxHeight: fit.maxHeight }}
    >
      <Reveal className="flex grow flex-col">
        <ul
          id={id}
          ref={(el) => {
            railRef.current = el;
            viewRef.current = el;
          }}
          onScroll={onScroll}
          onPointerEnter={(e) => {
            if (e.pointerType === "mouse") hold.current.hover = true;
          }}
          onPointerLeave={() => {
            hold.current.hover = false;
            hold.current.until = performance.now() + 800;
          }}
          onPointerDown={touch}
          onTouchStart={touch}
          onWheel={touch}
          onKeyDown={touch}
          onFocus={() => (hold.current.focus = true)}
          onBlur={() => (hold.current.focus = false)}
          aria-label="Papers and preprints built with torch_brain"
          className="-mx-4 grid grow auto-cols-[80%] grid-flow-col scroll-px-4 gap-3 overflow-x-auto overflow-y-hidden overscroll-x-contain px-4 [scrollbar-width:none] sm:-mx-6 sm:auto-cols-[42%] sm:scroll-px-6 sm:gap-4 sm:px-6 lg:auto-cols-[28%] [&::-webkit-scrollbar]:hidden [--fade:2rem] sm:[--fade:4rem]"
          style={{
            gridTemplateRows: `repeat(${fit.rows}, 1fr)`,
            maskImage: mask,
            WebkitMaskImage: mask,
          }}
        >
          {Array.from({ length: COPIES }, (_, copy) =>
            PAPERS.map((p) => {
              const color = TAG_COLORS[p.tag] ?? "#d1d5db";
              // Only the middle copy is read out and reachable with Tab.
              const clone = copy !== 1;
              return (
                <li
                  key={`${copy}-${p.name}`}
                  className="flex"
                  aria-hidden={clone || undefined}
                >
                  <a
                    href={p.url}
                    tabIndex={clone ? -1 : undefined}
                    className="group flex w-full flex-col justify-between rounded-xl border border-white/[0.07] bg-white/[0.02] p-4 outline-none transition hover:border-flame/35 hover:bg-white/[0.04] focus-visible:ring-2 focus-visible:ring-flame/70 focus-visible:ring-inset sm:p-5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-3 text-xs">
                        <span
                          className="flex items-center gap-2"
                          style={{ color }}
                        >
                          <span
                            className="size-1.5 rounded-full"
                            style={{ background: color }}
                            aria-hidden
                          />
                          {p.tag}
                        </span>
                        <i
                          className="fa-solid fa-arrow-up-right-from-square text-[11px] text-gray-500 transition group-hover:text-flame"
                          aria-hidden
                        ></i>
                      </div>
                      <div className="mt-2.5 text-lg/7 font-bold sm:text-xl/7">
                        {p.name}
                      </div>
                      <p className="mt-1 text-sm text-pretty text-gray-300">
                        {p.title}
                      </p>
                    </div>
                    <div className="pt-3 font-mono text-xs text-gray-500 sm:pt-4">
                      {p.venue}
                    </div>
                  </a>
                </li>
              );
            }),
          )}
        </ul>

        <div className="mt-3 flex shrink-0 items-center justify-between gap-4 sm:mt-4">
          {/* where in the loop of papers we are */}
          <div
            className="relative h-0.5 w-28 overflow-hidden rounded-full bg-white/10 sm:w-48"
            aria-hidden
          >
            {[0, 1].map((i) => (
              <div
                key={i}
                ref={(el) => {
                  barRefs.current[i] = el;
                }}
                className="absolute inset-y-0 left-0 rounded-full bg-flame/80"
              />
            ))}
          </div>
          {/* Touch screens swipe instead. */}
          <div className="hidden gap-2 sm:flex">
            <button
              onClick={() => page(-1)}
              aria-controls={id}
              aria-label="Previous papers"
              className={button}
            >
              <i className="fa-solid fa-arrow-left" aria-hidden></i>
            </button>
            <button
              onClick={() => page(1)}
              aria-controls={id}
              aria-label="Next papers"
              className={button}
            >
              <i className="fa-solid fa-arrow-right" aria-hidden></i>
            </button>
          </div>
        </div>
      </Reveal>
    </div>
  );
}

function Research() {
  return (
    <Section
      id="research"
      eyebrow="Built for research"
      title="Powering a growing body of NeuroAI research."
      lead={
        <>
          <span className="font-mono text-white">torch_brain</span> was
          developed alongside the POYO family of models, and has since been used
          in ten more papers and preprints.
        </>
      }
    >
      <Stats />

      <PaperRail />
    </Section>
  );
}

export default Research;
