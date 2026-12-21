import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import Code from "../components/Code";
import { C, Eyebrow, Lead, More, Slide, Title } from "../components/Section";
import { LINKS } from "../lib/content";
import { SliceFigure } from "../figures/RecordingFigure";
import {
  computeLayout,
  DURATION,
  makeSliceRecording,
  windowRect,
  type Win,
} from "../figures/recording";
import {
  useAnimationFrame,
  useElementWidth,
  useInView,
  useMediaQuery,
  usePageVisible,
  SHORT,
  TALL,
  usePrefersReducedMotion,
} from "../lib/hooks";
import { mulberry32, uniform } from "../lib/random";
import {
  countEvents,
  countIntervals,
  countSamples,
  type ReachRecording,
} from "../lib/synth";

const MIN_LEN = 0.4;
const MAX_LEN = 6;
const HOLD_MS = 1800; // pause between automatic moves
const TWEEN_MS = 1200;
const RESUME_MS = 6000; // automatic moves resume this long after a drag

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));
const ease = (p: number) =>
  p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;

/* -------------------------------------------------------------------------- */
/* The plot, with a window that can also be dragged                            */
/* -------------------------------------------------------------------------- */

function SlicePlot({
  rec,
  win,
  counts,
  onUserMove,
}: {
  rec: ReachRecording;
  win: Win;
  counts: string[];
  onUserMove: (w: Win) => void;
}) {
  const [plotRef, width] = useElementWidth<HTMLDivElement>();
  const tall = useMediaQuery(TALL);
  const short = useMediaQuery(SHORT);
  // Phones and short laptop windows use the smallest lane heights.
  const size = (width > 0 && width < 520) || short ? 0 : tall ? 2 : 1;
  const L = useMemo(
    () => (width > 0 ? computeLayout(width, size, "slice") : null),
    [width, size],
  );
  const drag = useRef<{
    mode: string;
    x0: number;
    a0: number;
    b0: number;
  } | null>(null);

  const secondsPerPx = () =>
    L ? DURATION / L.data.lanes[0].data.w : DURATION / Math.max(1, width);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    const role = (e.target as HTMLElement)
      .closest("[data-role]")
      ?.getAttribute("data-role");
    if (role !== "window" && role !== "left" && role !== "right") return;
    e.preventDefault();
    drag.current = { mode: role, x0: e.clientX, a0: win.a, b0: win.b };
    e.currentTarget.setPointerCapture(e.pointerId);
    onUserMove(win);
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const dt = (e.clientX - d.x0) * secondsPerPx();
    const len = d.b0 - d.a0;
    if (d.mode === "window") {
      const a = clamp(d.a0 + dt, 0, DURATION - len);
      onUserMove({ a, b: a + len });
    } else if (d.mode === "left") {
      const a = clamp(d.a0 + dt, Math.max(0, d.b0 - MAX_LEN), d.b0 - MIN_LEN);
      onUserMove({ a, b: d.b0 });
    } else {
      const b = clamp(
        d.b0 + dt,
        d.a0 + MIN_LEN,
        Math.min(DURATION, d.a0 + MAX_LEN),
      );
      onUserMove({ a: d.a0, b });
    }
  };

  const endDrag = () => {
    drag.current = null;
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 0.5 : 0.1;
    const len = win.b - win.a;
    let next: Win | null = null;
    if (e.key === "ArrowLeft")
      next = { a: Math.max(0, win.a - step), b: Math.max(len, win.b - step) };
    if (e.key === "ArrowRight")
      next = {
        a: Math.min(DURATION - len, win.a + step),
        b: Math.min(DURATION, win.b + step),
      };
    if (e.key === "ArrowUp")
      next = { a: win.a, b: Math.min(DURATION, win.a + MAX_LEN, win.b + step) };
    if (e.key === "ArrowDown")
      next = { a: win.a, b: Math.max(win.a + MIN_LEN, win.b - step) };
    if (next) {
      e.preventDefault();
      onUserMove(next);
    }
  };

  const r = L ? windowRect(L, win) : null;

  return (
    <div
      ref={plotRef}
      className="relative touch-pan-y select-none"
      style={{ height: L?.height ?? computeLayout(600, 1, "slice").height }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
      {L && (
        <svg
          width={L.width}
          height={L.height}
          viewBox={`0 0 ${L.width} ${L.height}`}
          role="img"
          aria-label="A Data object with spikes, lfp, hand and trials fields. A dashed window moves along the recording; below it, the sliced view shows every field cropped to that window, with time starting at zero."
          className="absolute inset-0 block"
        >
          <SliceFigure L={L} rec={rec} win={win} counts={counts} />
        </svg>
      )}

      {/* the window's handles, for dragging and the keyboard */}
      {r && (
        <div
          data-role="window"
          role="slider"
          tabIndex={0}
          aria-label="Slice window. Arrow keys move it, up and down change its length."
          aria-valuemin={0}
          aria-valuemax={DURATION}
          aria-valuenow={Number(win.a.toFixed(2))}
          aria-valuetext={`from ${win.a.toFixed(2)} to ${win.b.toFixed(2)} seconds`}
          onKeyDown={onKeyDown}
          className="absolute z-10 cursor-grab touch-pan-y rounded-[2px] outline-none focus-visible:ring-2 focus-visible:ring-accent/60 active:cursor-grabbing"
          style={{
            left: r.x0,
            width: Math.max(2, r.x1 - r.x0),
            top: r.top,
            height: r.bottom - r.top,
          }}
        >
          {(["left", "right"] as const).map((side) => (
            <div
              key={side}
              data-role={side}
              className={`absolute top-0 h-full w-3 cursor-ew-resize touch-pan-y ${
                side === "left" ? "-left-1.5" : "-right-1.5"
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Section                                                                    */
/* -------------------------------------------------------------------------- */

function randomWindow(rng: () => number): Win {
  const len = uniform(rng, 0.8, 3.4);
  const a = uniform(rng, 0, DURATION - len);
  return { a, b: a + len };
}

function SliceDemo() {
  const [nearRef, near] = useInView<HTMLDivElement>({
    once: true,
    rootMargin: "600px",
  });
  const [viewRef, inView] = useInView<HTMLDivElement>({ threshold: 0.25 });
  const pageVisible = usePageVisible();
  const reduced = usePrefersReducedMotion();
  const rec = useMemo(() => (near ? makeSliceRecording() : null), [near]);

  const [win, setWin] = useState<Win>({ a: 2.4, b: 4.4 });
  const rng = useRef(mulberry32(42));
  const tween = useRef<{ from: Win; to: Win; t0: number } | null>(null);
  const nextAt = useRef(-1); // when the next automatic move starts
  const winRef = useRef(win);
  useEffect(() => {
    winRef.current = win;
  }, [win]);

  const onFrame = useCallback(() => {
    const now = performance.now();
    if (nextAt.current < 0) {
      // Show the first window for a moment before moving it.
      nextAt.current = now + HOLD_MS;
      return;
    }
    const tw = tween.current;
    if (tw) {
      const p = Math.min(1, (now - tw.t0) / TWEEN_MS);
      const e = ease(p);
      setWin({
        a: tw.from.a + (tw.to.a - tw.from.a) * e,
        b: tw.from.b + (tw.to.b - tw.from.b) * e,
      });
      if (p >= 1) {
        tween.current = null;
        nextAt.current = now + HOLD_MS;
      }
    } else if (now >= nextAt.current) {
      tween.current = {
        from: winRef.current,
        to: randomWindow(rng.current),
        t0: now,
      };
    }
  }, []);

  useAnimationFrame(onFrame, !!rec && inView && pageVisible && !reduced);

  const onUserMove = useCallback((w: Win) => {
    tween.current = null;
    nextAt.current = performance.now() + RESUME_MS;
    setWin(w);
  }, []);

  const counts = rec
    ? [
        `${countEvents(rec.spikeTimes, win.a, win.b)} spikes`,
        `${countSamples(rec.lfpRate, rec.lfp[0].length, win.a, win.b)} samples`,
        `${countSamples(rec.handRate, rec.handVel[0].length, win.a, win.b)} samples`,
        (() => {
          const n = countIntervals(rec.trials, win.a, win.b);
          return `${n} ${n === 1 ? "trial" : "trials"}`;
        })(),
      ]
    : ["", "", "", ""];

  const code = `data = Data(
    spikes=IrregularTimeSeries(timestamps=..., unit_index=...),
    lfp=RegularTimeSeries(raw=..., sampling_rate=250.0),
    hand=RegularTimeSeries(vel=..., sampling_rate=100.0),
    trials=Interval(start=..., end=...),
)
window = data.slice(${win.a.toFixed(2)}, ${win.b.toFixed(2)})`;

  return (
    <Slide id="data">
      <div
        ref={nearRef}
        className="grid grid-cols-1 gap-x-12 gap-y-10 md:grid-cols-[minmax(0,11fr)_minmax(0,13fr)] md:items-center"
      >
        <div>
          <Eyebrow>Data format</Eyebrow>
          <Title>Crop every signal to the same time window.</Title>
          <Lead className="mt-4">
            A recording is one <C>Data</C> object. Spike times stay spike times,
            sampled signals keep their own sampling rate, and trials are
            intervals. Ask for a time window and every signal is cropped to it
            together.
          </Lead>
          <Code code={code} className="mt-6" />
          <More href={LINKS.dataGuide} className="mt-5">
            Read the data format guide
          </More>
        </div>

        <div ref={viewRef}>
          {rec ? (
            <SlicePlot
              rec={rec}
              win={win}
              counts={counts}
              onUserMove={onUserMove}
            />
          ) : (
            <div style={{ height: computeLayout(600, 1, "slice").height }} />
          )}
          <p className="mt-3 text-[13px] text-mute">
            Timestamps in the window start at 0. Synthetic data; drag the window
            to try another slice.
          </p>
        </div>
      </div>
    </Slide>
  );
}

export default SliceDemo;
