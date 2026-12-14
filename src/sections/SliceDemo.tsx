import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from "react";
import { C, Reveal, Section } from "../components/Section";
import { COLORS, withAlpha } from "../lib/colors";
import { LINKS } from "../lib/content";
import {
  setupCanvas,
  useAnimationFrame,
  useGrowingVisual,
  useInView,
  usePageVisible,
  usePrefersReducedMotion,
} from "../lib/hooks";
import { mulberry32, uniform } from "../lib/random";
import {
  countEvents,
  countIntervals,
  countSamples,
  makeReachRecording,
  type ReachRecording,
} from "../lib/synth";

const DURATION = 12; // seconds
const MIN_LEN = 0.4;
const MAX_LEN = 6;
const HOLD_MS = 1500; // pause between automatic moves
const TWEEN_MS = 1100;

interface Track {
  name: string;
  type: string;
  rate?: string;
  color: string;
  h: [number, number]; // height on [mobile, desktop]
}

const TRACKS: Track[] = [
  {
    name: "spikes",
    type: "IrregularTimeSeries",
    color: COLORS.irregular,
    h: [50, 84],
  },
  {
    name: "lfp",
    type: "RegularTimeSeries",
    rate: "250 Hz",
    color: COLORS.regular,
    h: [32, 54],
  },
  {
    name: "hand.vel",
    type: "RegularTimeSeries",
    rate: "100 Hz",
    color: COLORS.regular,
    h: [28, 42],
  },
  { name: "trials", type: "Interval", color: COLORS.interval, h: [14, 14] },
];
// Each track has a strip above it for its label. On mobile, the label sits on
// the track itself instead, to save height.
const LABEL_H = 18;
const TRACK_GAP: [number, number] = [8, 6]; // [mobile, desktop]
const AXIS_H = 24;
const CHIP_H = 32; // strip above the plot, for the slice() chip

// How much taller than their base size the tracks may grow to fill spare
// height, on [mobile, desktop]. Trials are thin bars, so they don't grow.
const MAX_SCALE: [number, number] = [2, 1.5];
const grows = (t: Track) => t.name !== "trials";
const isMobile = (width: number) => width > 0 && width < 640;

function computeLayout(mobile: boolean, scale = 1) {
  const labelH = mobile ? 0 : LABEL_H;
  const gap = TRACK_GAP[mobile ? 0 : 1];
  let y = 0;
  const rows = TRACKS.map((t) => {
    const top = y + labelH;
    const h = t.h[mobile ? 0 : 1] * (grows(t) ? scale : 1);
    y = top + h + gap;
    return { top, h };
  });
  const plotH = y - gap;
  return { rows, plotH, labelH, total: plotH + AXIS_H };
}
type Layout = ReturnType<typeof computeLayout>;

/** The plot's full height (with the chip strip) at the given scale. */
const plotHeight = (mobile: boolean, scale = 1) =>
  CHIP_H + computeLayout(mobile, scale).total;

/** The scale at which the plot is `height` px tall, within the bounds. */
function scaleFor(mobile: boolean, height: number) {
  const growing = TRACKS.filter(grows).reduce(
    (sum, t) => sum + t.h[mobile ? 0 : 1],
    0,
  );
  const scale = 1 + (height - plotHeight(mobile)) / growing;
  return Math.min(MAX_SCALE[mobile ? 0 : 1], Math.max(1, scale));
}

interface Win {
  a: number;
  b: number;
}

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));
const ease = (p: number) =>
  p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;

/* -------------------------------------------------------------------------- */
/* Static drawing of the recording                                            */
/* -------------------------------------------------------------------------- */

function drawRecording(
  ctx: CanvasRenderingContext2D,
  rec: ReachRecording,
  w: number,
  lay: Layout,
) {
  ctx.clearRect(0, 0, w, lay.total);
  const x = (t: number) => (t / rec.duration) * w;

  // spikes
  {
    const { top, h } = lay.rows[0];
    const rowH = h / rec.numUnits;
    for (const parity of [0, 1]) {
      ctx.fillStyle = parity ? COLORS.irregular : "#a3e635";
      for (let k = 0; k < rec.spikeTimes.length; k++) {
        const u = rec.spikeUnits[k];
        if (u % 2 !== parity) continue;
        ctx.fillRect(
          x(rec.spikeTimes[k]) - 0.6,
          top + u * rowH + rowH * 0.12,
          1.3,
          rowH * 0.76,
        );
      }
    }
  }

  // regular signals
  const line = (
    values: Float32Array,
    rate: number,
    mid: number,
    amp: number,
    color: string,
  ) => {
    ctx.beginPath();
    for (let i = 0; i < values.length; i++) {
      const px = x(i / rate);
      const py = mid - values[i] * amp;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.stroke();
  };

  {
    const { top, h } = lay.rows[1];
    const band = h / rec.lfp.length;
    const shades = [COLORS.regular, "#22d3ee", "#a5f3fc"];
    rec.lfp.forEach((ch, c) =>
      line(ch, rec.lfpRate, top + band * (c + 0.5), band * 0.5, shades[c % 3]),
    );
  }

  {
    const { top, h } = lay.rows[2];
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    ctx.fillRect(0, top + h / 2, w, 1);
    line(rec.handVel[0], rec.handRate, top + h / 2, h * 0.44, COLORS.regular);
    line(rec.handVel[1], rec.handRate, top + h / 2, h * 0.44, "#38bdf8");
  }

  {
    const { top, h } = lay.rows[3];
    ctx.fillStyle = withAlpha(COLORS.interval, 0.85);
    for (const tr of rec.trials) {
      ctx.beginPath();
      ctx.roundRect(x(tr.start), top, x(tr.end) - x(tr.start), h, 3);
      ctx.fill();
    }
  }

  // time axis
  const axisY = lay.plotH + 6;
  ctx.fillStyle = "rgba(255,255,255,0.25)";
  ctx.fillRect(0, axisY, w, 1);
  ctx.font = "11px 'JetBrains Mono', monospace";
  ctx.fillStyle = "#6b7280";
  const every = w < 640 ? 2 : 1;
  for (let s = 0; s <= rec.duration; s++) {
    ctx.fillRect(x(s) - 0.5, axisY, 1, 4);
    if (s % every) continue;
    const label = s === rec.duration ? `${s} s` : `${s}`;
    ctx.textAlign = s === 0 ? "left" : s === rec.duration ? "right" : "center";
    ctx.fillText(label, x(s), axisY + 17);
  }
}

const RecordingCanvas = memo(function RecordingCanvas({
  rec,
  width,
  layout,
}: {
  rec: ReachRecording;
  width: number;
  layout: Layout;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    if (!ref.current || width === 0) return;
    const ctx = setupCanvas(ref.current, width, layout.total);
    if (ctx) drawRecording(ctx, rec, width, layout);
  }, [rec, width, layout]);
  return (
    <canvas
      ref={ref}
      aria-hidden
      className="absolute left-0"
      style={{ top: CHIP_H }}
    />
  );
});

/* -------------------------------------------------------------------------- */
/* Interactive slicing                                                         */
/* -------------------------------------------------------------------------- */

function SlicePlot({
  rec,
  win,
  onUserMove,
  width,
  height,
}: {
  rec: ReachRecording;
  win: Win;
  onUserMove: (w: Win) => void;
  /** The space the plot has; its tracks grow to fill the height. */
  width: number;
  height: number;
}) {
  const plotRef = useRef<HTMLDivElement | null>(null);
  const mobile = isMobile(width);
  const scale = scaleFor(mobile, height);
  const layout = useMemo(() => computeLayout(mobile, scale), [mobile, scale]);
  const drag = useRef<{
    mode: string;
    x0: number;
    a0: number;
    b0: number;
  } | null>(null);
  const dragged = useRef(false); // so the click that ends a drag is ignored

  const x = (t: number) => (t / DURATION) * width;
  const xa = x(win.a);
  const xb = x(win.b);

  const secondsPerPx = () =>
    DURATION / Math.max(1, plotRef.current?.clientWidth ?? 1);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    dragged.current = false;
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
    dragged.current = true;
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

  // Clicking (or tapping) the plot moves the window there.
  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    if (dragged.current) {
      dragged.current = false;
      return;
    }
    const role = (e.target as HTMLElement)
      .closest("[data-role]")
      ?.getAttribute("data-role");
    if (role) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const t = ((e.clientX - rect.left) / rect.width) * DURATION;
    const len = win.b - win.a;
    const a = clamp(t - len / 2, 0, DURATION - len);
    onUserMove({ a, b: a + len });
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

  const chipCenter = clamp((xa + xb) / 2, 80, Math.max(80, width - 80));

  return (
    <div
      ref={plotRef}
      className="absolute inset-x-0 top-0 select-none touch-pan-y"
      style={{ height: CHIP_H + layout.total }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onClick={onClick}
    >
      {width > 0 && <RecordingCanvas rec={rec} width={width} layout={layout} />}

      {/* dim what is outside the window */}
      <div
        className="pointer-events-none absolute left-0 bg-[#0e0e0e]/70"
        style={{ top: CHIP_H, height: layout.plotH, width: Math.max(0, xa) }}
      />
      <div
        className="pointer-events-none absolute right-0 bg-[#0e0e0e]/70"
        style={{
          top: CHIP_H,
          height: layout.plotH,
          width: Math.max(0, width - xb),
        }}
      />

      {/* track labels */}
      {layout.rows.map((r, i) => (
        <div
          key={TRACKS[i].name}
          className={`pointer-events-none absolute left-0 z-20 flex items-baseline gap-2 rounded-r bg-[#0e0e0e]/80 pr-2 font-mono ${
            mobile ? "text-[10px] leading-[14px]" : "text-xs leading-[18px]"
          }`}
          style={{ top: CHIP_H + r.top - layout.labelH }}
        >
          <span style={{ color: TRACKS[i].color }}>{TRACKS[i].name}</span>
          {!mobile && (
            <span className="text-gray-500">
              {TRACKS[i].type}
              {TRACKS[i].rate && <> · {TRACKS[i].rate}</>}
            </span>
          )}
        </div>
      ))}

      {/* the slice window */}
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
        className="absolute z-10 cursor-grab touch-none rounded-md border-[1.5px] border-dashed border-data bg-data/[0.05] shadow-[0_0_40px_-8px_rgba(252,211,77,0.35)] outline-none focus-visible:ring-2 focus-visible:ring-data/60 active:cursor-grabbing"
        style={{
          left: xa,
          width: Math.max(2, xb - xa),
          top: CHIP_H - 5,
          height: layout.plotH + 10,
        }}
      >
        {(["left", "right"] as const).map((side) => (
          <div
            key={side}
            data-role={side}
            className={`absolute top-0 flex h-full w-4 cursor-ew-resize touch-none items-center justify-center ${
              side === "left" ? "-left-2" : "-right-2"
            }`}
          >
            <div className="h-10 w-1.5 rounded-full bg-data shadow-[0_0_10px_rgba(252,211,77,0.6)]" />
          </div>
        ))}
      </div>

      {/* slice() chip */}
      <div
        className="pointer-events-none absolute top-0 -translate-x-1/2 whitespace-nowrap rounded-md border border-data/40 bg-[#17140b] px-2.5 py-1 font-mono text-xs text-data sm:text-[13px]"
        style={{ left: chipCenter }}
      >
        .slice({win.a.toFixed(2)}, {win.b.toFixed(2)})
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Section                                                                    */
/* -------------------------------------------------------------------------- */

function randomWindow(rng: () => number): Win {
  const len = uniform(rng, 0.8, 3.6);
  const a = uniform(rng, 0, DURATION - len);
  return { a, b: a + len };
}

function SliceDemo() {
  const [nearRef, near] = useInView<HTMLDivElement>({
    once: true,
    rootMargin: "600px",
  });
  const [viewRef, inView] = useInView<HTMLDivElement>({ threshold: 0.25 });
  const { outerRef, outerStyle, visualRef, size } = useGrowingVisual<
    HTMLDivElement,
    HTMLDivElement
  >((w) => plotHeight(isMobile(w), MAX_SCALE[isMobile(w) ? 0 : 1]));
  const pageVisible = usePageVisible();
  const reduced = usePrefersReducedMotion();
  const rec = useMemo(
    () => (near ? makeReachRecording(7, DURATION) : null),
    [near],
  );

  const [win, setWin] = useState<Win>({ a: 2.4, b: 4.4 });
  const [auto, setAuto] = useState(true);
  const [tweening, setTweening] = useState(false);
  const rng = useRef(mulberry32(42));
  const tween = useRef<{ from: Win; to: Win; t0: number } | null>(null);
  const nextAt = useRef(-1); // when the next automatic move starts
  const winRef = useRef(win);
  useEffect(() => {
    winRef.current = win;
  }, [win]);

  const tweenTo = useCallback((to: Win) => {
    tween.current = { from: winRef.current, to, t0: performance.now() };
    setTweening(true);
  }, []);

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
        setTweening(false);
      }
    } else if (auto && now >= nextAt.current) {
      tweenTo(randomWindow(rng.current));
    }
  }, [auto, tweenTo]);

  useAnimationFrame(
    onFrame,
    !!rec && inView && pageVisible && !reduced && (auto || tweening),
  );

  const onUserMove = useCallback((w: Win) => {
    setAuto(false);
    tween.current = null;
    setTweening(false);
    setWin(w);
  }, []);

  const counts = rec && [
    {
      n: countEvents(rec.spikeTimes, win.a, win.b),
      field: "spikes",
      unit: "",
      color: COLORS.irregular,
    },
    {
      n: countSamples(rec.lfpRate, rec.lfp[0].length, win.a, win.b),
      field: "lfp",
      unit: " samples",
      color: COLORS.regular,
    },
    {
      n: countSamples(rec.handRate, rec.handVel[0].length, win.a, win.b),
      field: "hand.vel",
      unit: " samples",
      color: COLORS.regular,
    },
    {
      n: countIntervals(rec.trials, win.a, win.b),
      field: "trials",
      unit: "",
      color: COLORS.interval,
    },
  ];

  const button =
    "flex size-11 items-center justify-center gap-2 rounded-md border border-white/10 bg-white/5 text-sm text-gray-200 transition hover:bg-white/10 sm:h-9 sm:w-auto sm:px-3";

  return (
    <Section
      id="data"
      eyebrow="Time-indexed data format"
      more={{ href: LINKS.dataGuide, label: "Read the data format guide" }}
      title="Multi-modal by design."
      lead={
        <>
          All kinds of neural and behavioral signals live in the same{" "}
          <C className="text-data">Data</C> object. One{" "}
          <C className="text-data">slice()</C> call crops all of them to the
          same time window. Perfectly aligned, whatever their sampling rates.
        </>
      }
    >
      <div
        ref={(el) => {
          nearRef.current = el;
          outerRef.current = el;
        }}
        className="flex grow flex-col"
        style={outerStyle}
      >
        <Reveal className="flex grow flex-col">
          <div
            ref={viewRef}
            className="flex grow flex-col rounded-2xl border border-white/10 bg-white/[0.02] p-3 sm:p-4"
          >
            <div
              ref={visualRef}
              className="relative grow"
              style={{ minHeight: plotHeight(isMobile(size.width)) }}
            >
              {rec && size.width > 0 && (
                <SlicePlot
                  rec={rec}
                  win={win}
                  onUserMove={onUserMove}
                  width={size.width}
                  height={size.height}
                />
              )}
            </div>

            <div className="mt-3 flex items-center justify-between gap-3">
              {/* what the slice holds */}
              <div className="grid min-w-0 grid-cols-2 gap-x-4 gap-y-0.5 font-mono text-xs sm:flex sm:flex-wrap sm:items-baseline sm:gap-x-2 sm:text-sm">
                <span className="hidden text-gray-500 sm:inline">→</span>
                {counts?.map((c, i) => (
                  <span key={c.field} className="whitespace-nowrap">
                    {i > 0 && (
                      <span className="mr-2 hidden text-gray-600 sm:inline">
                        ·
                      </span>
                    )}
                    <span className="text-gray-100 tabular-nums">{c.n}</span>{" "}
                    <span style={{ color: c.color }}>{c.field}</span>
                    <span className="hidden text-gray-400 lg:inline">
                      {c.unit}
                    </span>
                  </span>
                ))}
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <span className="mr-2 hidden items-center gap-2 text-sm text-gray-400 lg:flex">
                  <i
                    className="fa-solid fa-hand-pointer text-data"
                    aria-hidden
                  ></i>
                  Drag or click to slice
                </span>
                <button
                  onClick={() => {
                    setAuto(false);
                    tweenTo(randomWindow(rng.current));
                  }}
                  aria-label="Random slice"
                  className={button}
                >
                  <i className="fa-solid fa-shuffle" aria-hidden></i>
                  <span className="hidden sm:inline">Random slice</span>
                </button>
                <button
                  onClick={() => {
                    nextAt.current = 0;
                    setAuto((v) => !v);
                  }}
                  aria-label={
                    auto ? "Pause the animation" : "Play the animation"
                  }
                  className={`${button} sm:w-9 sm:px-0`}
                >
                  <i
                    className={`fa-solid ${auto ? "fa-pause" : "fa-play"}`}
                    aria-hidden
                  ></i>
                </button>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </Section>
  );
}

export default SliceDemo;
