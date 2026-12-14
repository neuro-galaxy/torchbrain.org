import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type RefObject,
} from "react";
import { Reveal, Section } from "../components/Section";
import { BRAINSET_GROUPS, NUM_BRAINSETS, PAPERS } from "../lib/content";
import { useInView, usePrefersReducedMotion } from "../lib/hooks";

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

/** Where the rail is scrolled to, as fractions of its full width. */
interface RailScroll {
  start: number;
  size: number;
  atStart: boolean;
  atEnd: boolean;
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

/**
 * All papers, as one horizontal rail that snaps card by card: swipe it on
 * touch screens, or use the arrows (or Tab through the cards).
 */
function PaperRail() {
  const id = useId();
  const outerRef = useRef<HTMLDivElement | null>(null);
  const railRef = useRef<HTMLUListElement | null>(null);
  const reduced = usePrefersReducedMotion();
  const fit = useRailFit(outerRef, railRef);
  const [scroll, setScroll] = useState<RailScroll>({
    start: 0,
    size: 1,
    atStart: true,
    atEnd: false,
  });

  const update = useCallback(() => {
    const el = railRef.current;
    if (!el) return;
    const { scrollLeft, scrollWidth, clientWidth } = el;
    const max = scrollWidth - clientWidth;
    const size = Math.min(1, clientWidth / scrollWidth);
    const next = {
      start: max > 0 ? (scrollLeft / max) * (1 - size) : 0,
      size,
      atStart: scrollLeft <= 1,
      atEnd: scrollLeft >= max - 1,
    };
    setScroll((s) =>
      Math.abs(s.start - next.start) < 1e-3 &&
      Math.abs(s.size - next.size) < 1e-3 &&
      s.atStart === next.atStart &&
      s.atEnd === next.atEnd
        ? s
        : next,
    );
  }, []);

  useEffect(() => {
    const el = railRef.current;
    if (!el) return;
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [update]);

  /** Scrolls by as many columns of cards as are fully in view. */
  const page = (dir: 1 | -1) => {
    const el = railRef.current;
    if (!el) return;
    const items = [...el.children] as HTMLElement[];
    const next = items.find((li) => li.offsetLeft > items[0].offsetLeft);
    const step = next ? next.offsetLeft - items[0].offsetLeft : el.clientWidth;
    const n = Math.max(1, Math.floor(el.clientWidth / step));
    el.scrollBy({
      left: dir * n * step,
      behavior: reduced ? "auto" : "smooth",
    });
  };

  // Fade the edges that have more cards beyond them. The left fade stays in
  // the padding (hiding the sliver of the previous card), so it never dims
  // the first card in view.
  const left = scroll.atStart
    ? "#000"
    : "transparent calc(var(--fade-l) / 2), #000 var(--fade-l)";
  const right = scroll.atEnd
    ? "#000"
    : "#000 calc(100% - var(--fade-r)), transparent";
  const mask = `linear-gradient(90deg, ${left}, ${right})`;

  const button =
    "flex size-11 items-center justify-center rounded-md border border-white/10 bg-white/5 text-sm text-gray-200 transition enabled:hover:bg-white/10 disabled:opacity-35 lg:size-9";

  return (
    <div
      ref={outerRef}
      className="flex min-h-min grow flex-col"
      style={{ maxHeight: fit.maxHeight }}
    >
      <Reveal className="flex grow flex-col">
        <ul
          id={id}
          ref={railRef}
          onScroll={update}
          aria-label="Papers and preprints built with torch_brain"
          className="-mx-4 grid grow auto-cols-[80%] grid-flow-col snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto overflow-y-hidden overscroll-x-contain px-4 [scrollbar-width:none] sm:-mx-6 sm:auto-cols-[42%] sm:scroll-px-6 sm:gap-4 sm:px-6 lg:auto-cols-[28%] [&::-webkit-scrollbar]:hidden [--fade-l:1rem] [--fade-r:2.5rem] sm:[--fade-l:1.5rem] sm:[--fade-r:5rem]"
          style={{
            gridTemplateRows: `repeat(${fit.rows}, 1fr)`,
            maskImage: mask,
            WebkitMaskImage: mask,
          }}
        >
          {PAPERS.map((p) => {
            const color = TAG_COLORS[p.tag] ?? "#d1d5db";
            return (
              <li key={p.name} className="flex snap-start">
                <a
                  href={p.url}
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
          })}
        </ul>

        <div className="mt-3 flex shrink-0 items-center justify-between gap-4 sm:mt-4">
          {/* how far along the rail we are */}
          <div
            className="relative h-0.5 w-28 overflow-hidden rounded-full bg-white/10 sm:w-48"
            aria-hidden
          >
            <div
              className="absolute inset-y-0 rounded-full bg-flame/80"
              style={{
                left: `${scroll.start * 100}%`,
                width: `${scroll.size * 100}%`,
              }}
            />
          </div>
          {/* Touch screens swipe instead. */}
          <div className="hidden gap-2 sm:flex">
            <button
              onClick={() => page(-1)}
              disabled={scroll.atStart}
              aria-controls={id}
              aria-label="Previous papers"
              className={button}
            >
              <i className="fa-solid fa-arrow-left" aria-hidden></i>
            </button>
            <button
              onClick={() => page(1)}
              disabled={scroll.atEnd}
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
      eyebrow="Used in research"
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
