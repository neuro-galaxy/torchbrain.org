import {
  memo,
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
import { COLORS, withAlpha } from "../lib/colors";
import { LINKS } from "../lib/content";
import {
  setupCanvas,
  useAnimationFrame,
  useElementWidth,
  useInView,
  useMediaQuery,
  usePageVisible,
  TALL,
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
const HOLD_MS = 1800; // pause between automatic moves
const TWEEN_MS = 1200;
const RESUME_MS = 6000; // automatic moves resume this long after a drag

interface Track {
  name: string;
  type: string;
  rate?: string;
  color: string;
  h: [number, number, number]; // height on [mobile, laptop, tall laptop]
}

const TRACKS: Track[] = [
  {
    name: "spikes",
    type: "IrregularTimeSeries",
    color: COLORS.irregular,
    h: [96, 140, 184],
  },
  {
    name: "lfp",
    type: "RegularTimeSeries",
    rate: "250 Hz",
    color: COLORS.regular,
    h: [54, 70, 88],
  },
  {
    name: "hand",
    type: "RegularTimeSeries",
    rate: "100 Hz",
    color: COLORS.regular,
    h: [42, 50, 62],
  },
  { name: "trials", type: "Interval", color: COLORS.interval, h: [12, 14, 16] },
];
const LABEL_H = 24; // strip above each track, for its label
const TRACK_GAP = 8;
const AXIS_H = 26;
const CHIP_H = 30; // strip above the plot, for the slice() chip

function computeLayout(size: 0 | 1 | 2) {
  let y = 0;
  const rows = TRACKS.map((t) => {
    const top = y + LABEL_H;
    const h = t.h[size];
    y = top + h + TRACK_GAP;
    return { top, h };
  });
  const plotH = y - TRACK_GAP;
  return { rows, plotH, total: plotH + AXIS_H };
}
type Layout = ReturnType<typeof computeLayout>;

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

  // spikes: one row per unit, 1px ticks on the pixel grid
  {
    const { top, h } = lay.rows[0];
    const rowH = h / rec.numUnits;
    for (let k = 0; k < rec.spikeTimes.length; k++) {
      const u = rec.spikeUnits[k];
      ctx.fillStyle = withAlpha(COLORS.irregular, u % 2 ? 0.95 : 0.7);
      ctx.fillRect(
        Math.round(x(rec.spikeTimes[k])),
        Math.round(top + u * rowH + 0.5),
        1,
        Math.max(1, Math.round(rowH - 1)),
      );
    }
  }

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
    rec.lfp.forEach((ch, c) =>
      line(
        ch,
        rec.lfpRate,
        top + band * (c + 0.5),
        band * 0.5,
        withAlpha(COLORS.regular, [1, 0.75, 0.55][c % 3]),
      ),
    );
  }

  {
    const { top, h } = lay.rows[2];
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    ctx.fillRect(0, Math.round(top + h / 2), w, 1);
    line(rec.handVel[0], rec.handRate, top + h / 2, h * 0.44, COLORS.regular);
    line(
      rec.handVel[1],
      rec.handRate,
      top + h / 2,
      h * 0.44,
      withAlpha(COLORS.regular, 0.55),
    );
  }

  {
    const { top, h } = lay.rows[3];
    ctx.fillStyle = withAlpha(COLORS.interval, 0.85);
    for (const tr of rec.trials) {
      ctx.fillRect(
        Math.round(x(tr.start)),
        top,
        Math.round(x(tr.end) - x(tr.start)),
        h,
      );
    }
  }

  // time axis
  const axisY = lay.plotH + 7;
  ctx.fillStyle = "rgba(255,255,255,0.22)";
  ctx.fillRect(0, axisY, w, 1);
  ctx.font = "11px 'JetBrains Mono', monospace";
  ctx.fillStyle = "#6b7280";
  ctx.textBaseline = "alphabetic";
  const every = w < 520 ? 3 : w < 760 ? 2 : 1;
  for (let s = 0; s <= rec.duration; s++) {
    const px = Math.min(w - 1, Math.round(x(s)));
    ctx.fillRect(px, axisY, 1, 4);
    if (s % every) continue;
    const label = s === rec.duration ? `${s} s` : `${s}`;
    ctx.textAlign = s === 0 ? "left" : s === rec.duration ? "right" : "center";
    ctx.fillText(label, x(s), axisY + 18);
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
  const size = width > 0 && width < 560 ? 0 : tall ? 2 : 1;
  const layout = useMemo(() => computeLayout(size), [size]);
  const drag = useRef<{
    mode: string;
    x0: number;
    a0: number;
    b0: number;
  } | null>(null);

  const x = (t: number) => (t / DURATION) * width;
  const xa = x(win.a);
  const xb = x(win.b);

  const secondsPerPx = () =>
    DURATION / Math.max(1, plotRef.current?.clientWidth ?? 1);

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

  const chipCenter = clamp((xa + xb) / 2, 72, Math.max(72, width - 72));

  return (
    <div
      ref={plotRef}
      className="relative touch-pan-y select-none"
      style={{ height: CHIP_H + layout.total }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
      {width > 0 && <RecordingCanvas rec={rec} width={width} layout={layout} />}

      {/* dim what is outside the window */}
      <div
        className="pointer-events-none absolute left-0 bg-ink/75"
        style={{ top: CHIP_H, height: layout.plotH, width: Math.max(0, xa) }}
      />
      <div
        className="pointer-events-none absolute right-0 bg-ink/75"
        style={{
          top: CHIP_H,
          height: layout.plotH,
          width: Math.max(0, width - xb),
        }}
      />

      {/* track labels, with what the slice keeps of each field */}
      {layout.rows.map((r, i) => (
        <div
          key={TRACKS[i].name}
          className="pointer-events-none absolute inset-x-0 z-20 flex items-baseline justify-between gap-3 font-mono text-[11px] leading-6 sm:text-xs"
          style={{ top: CHIP_H + r.top - LABEL_H }}
        >
          <span className="flex items-baseline gap-2 bg-ink pr-2">
            <span className="text-gray-100">{TRACKS[i].name}</span>
            <span style={{ color: TRACKS[i].color }}>
              {TRACKS[i].type}
              {TRACKS[i].rate && (
                <span className="hidden text-gray-500 sm:inline">
                  {" "}
                  · {TRACKS[i].rate}
                </span>
              )}
            </span>
          </span>
          <span className="bg-ink pl-2 text-gray-400 tabular-nums">
            {counts[i]}
          </span>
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
        className="absolute z-10 cursor-grab touch-none border border-dashed border-white/80 bg-white/[0.04] outline-none focus-visible:ring-2 focus-visible:ring-white/40 active:cursor-grabbing"
        style={{
          left: xa,
          width: Math.max(2, xb - xa),
          top: CHIP_H - 4,
          height: layout.plotH + 8,
        }}
      >
        {(["left", "right"] as const).map((side) => (
          <div
            key={side}
            data-role={side}
            className={`absolute top-0 flex h-full w-3 cursor-ew-resize touch-none items-center justify-center ${
              side === "left" ? "-left-1.5" : "-right-1.5"
            }`}
          >
            <div className="h-6 w-[3px] rounded-full bg-white/80" />
          </div>
        ))}
      </div>

      {/* slice() chip */}
      <div
        className="pointer-events-none absolute top-0 -translate-x-1/2 rounded-[4px] border border-white/25 bg-panel px-2 py-0.5 font-mono text-xs whitespace-nowrap text-gray-100 tabular-nums"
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
  const rec = useMemo(
    () => (near ? makeReachRecording(7, DURATION, 26) : null),
    [near],
  );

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
          <Eyebrow>Time-indexed data format</Eyebrow>
          <Title>Crop every signal to the same time window.</Title>
          <Lead className="mt-4">
            A recording is a <C>Data</C> object made of typed, time-aware
            fields: spikes as{" "}
            <C className="text-irregular">IrregularTimeSeries</C>, sampled
            signals as <C className="text-regular">RegularTimeSeries</C>, trials
            as <C className="text-interval">Interval</C>. Every field carries
            its own timing, so one call crops them all, whatever their sampling
            rate.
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
            <div style={{ height: CHIP_H + computeLayout(1).total }} />
          )}
          <p className="mt-2 text-[13px] text-gray-500">
            Timestamps in the slice are relative to its start, so every sample
            looks the same to your model. Drag the window to try another slice.
          </p>
        </div>
      </div>
    </Slide>
  );
}

export default SliceDemo;
