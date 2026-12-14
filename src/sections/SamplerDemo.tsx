import { memo, useEffect, useMemo, useRef, useState } from "react";
import { Reveal, Section } from "../components/Section";
import { COLORS, withAlpha } from "../lib/colors";
import { LINKS } from "../lib/content";
import {
  setupCanvas,
  useGrowingVisual,
  useInView,
  useInterval,
  useShouldAnimate,
} from "../lib/hooks";
import { mulberry32 } from "../lib/random";
import { randomFixedWindows } from "../lib/samplers";
import { makeSession, type Interval, type Session } from "../lib/synth";

const DURATION = 60;

const SPLITS: (Interval & { name: "train" | "valid" | "test" })[] = [
  { name: "train", start: 0, end: 13 },
  { name: "valid", start: 13, end: 17 },
  { name: "train", start: 17, end: 31 },
  { name: "valid", start: 31, end: 35 },
  { name: "train", start: 35, end: 47 },
  { name: "test", start: 47, end: 60 },
];
const TRAIN = SPLITS.filter((s) => s.name === "train");

/** What RandomFixedWindowSampler yields in an epoch: new offsets, new order. */
const computeWindows = (windowLength: number, epoch: number): Interval[] =>
  randomFixedWindows(TRAIN, windowLength, mulberry32(1000 + epoch * 7));

// The raster's base height, on [mobile, desktop], and how much taller it may
// grow to fill spare height.
const RASTER_H: [number, number] = [52, 64];
const MAX_SCALE: [number, number] = [4, 3];
const isMobile = (width: number) => width > 0 && width < 640;
const rasterHeight = (width: number, scale = 1) =>
  RASTER_H[isMobile(width) ? 0 : 1] * scale;

/** Faint spike raster, as a backdrop for the windows. */
const RasterBackdrop = memo(function RasterBackdrop({
  session,
  width,
  height,
}: {
  session: Session;
  width: number;
  height: number;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    if (!ref.current || width === 0 || height === 0) return;
    const ctx = setupCanvas(ref.current, width, height);
    if (!ctx) return;
    const rowH = height / session.rows;
    ctx.fillStyle = withAlpha(COLORS.spikes, 0.13);
    session.spikes!.forEach((times, r) => {
      times.forEach((t) => {
        ctx.fillRect(
          (t / DURATION) * width,
          r * rowH + rowH * 0.2,
          1,
          rowH * 0.6,
        );
      });
    });
  }, [session, width, height]);
  return <canvas ref={ref} aria-hidden className="absolute inset-0" />;
});

/** The sampler's constructor call, with the live `window_length`. */
function Signature({
  windowLength,
  wrap = false,
}: {
  windowLength: number;
  /** Put the arguments on a second line. */
  wrap?: boolean;
}) {
  return (
    <code className="font-mono whitespace-pre text-gray-300">
      <span className="text-sky-300">RandomFixedWindowSampler</span>
      <span className="text-gray-500">(</span>
      {wrap && "\n  "}
      <span className="text-gray-500">..., </span>
      window_length=
      <span className="text-irregular tabular-nums">
        {windowLength.toFixed(2)}
      </span>
      <span className="text-gray-500">)</span>
    </code>
  );
}

// The last few epochs' windows, one row each: their boundaries shift from
// row to row, since every epoch draws a new random offset.
const EPOCH_ROWS = 3;

function SamplerDemo() {
  const [nearRef, near] = useInView<HTMLDivElement>({
    once: true,
    rootMargin: "600px",
  });
  const [viewRef, animate, reduced] = useShouldAnimate<HTMLDivElement>({
    threshold: 0.3,
  });
  const { outerRef, outerStyle, visualRef, size } = useGrowingVisual<
    HTMLDivElement,
    HTMLDivElement
  >((w) => rasterHeight(w, MAX_SCALE[isMobile(w) ? 0 : 1]));
  const session = useMemo(
    () => (near ? makeSession("spikes", 3, DURATION) : null),
    [near],
  );

  const [windowLength, setWindowLength] = useState(1);
  // Without motion, show a finished second epoch over the first.
  const [epoch, setEpoch] = useState(reduced ? 1 : 0);
  const [emitted, setEmitted] = useState(0);
  const holdMs = useRef(0);

  const windows = useMemo(
    () => computeWindows(windowLength, epoch),
    [windowLength, epoch],
  );
  const past = useMemo(() => {
    const out: { epoch: number; windows: Interval[] }[] = [];
    for (let e = Math.max(0, epoch - EPOCH_ROWS + 1); e < epoch; e++)
      out.push({ epoch: e, windows: computeWindows(windowLength, e) });
    return out;
  }, [windowLength, epoch]);
  const tickMs = Math.round(Math.min(300, Math.max(60, 5200 / windows.length)));

  useInterval(
    () => {
      if (emitted < windows.length) {
        setEmitted((e) => e + 1);
        return;
      }
      holdMs.current += tickMs;
      if (holdMs.current >= 1800) {
        holdMs.current = 0;
        setEmitted(0);
        setEpoch((e) => e + 1);
      }
    },
    animate ? tickMs : null,
  );

  const shown = reduced ? windows.length : emitted;
  const visible = windows.slice(0, shown);
  const pct = (t: number) => `${(t / DURATION) * 100}%`;

  const slider = (className: string) => (
    <input
      type="range"
      min={0.25}
      max={3}
      step={0.25}
      value={windowLength}
      aria-label="window_length"
      aria-valuetext={`${windowLength} seconds`}
      onChange={(e) => {
        setWindowLength(Number(e.target.value));
        holdMs.current = 0;
        setEmitted(0);
        setEpoch(0);
      }}
      className={`cursor-pointer accent-[#bef264] ${className}`}
    />
  );

  const counter = (
    <div className="font-mono text-[11px] whitespace-nowrap text-gray-400 sm:text-xs">
      epoch <span className="text-gray-100 tabular-nums">{epoch + 1}</span>
      <span className="mx-1.5 text-gray-600">·</span>
      <span className="text-gray-100 tabular-nums">{shown}</span>/
      {windows.length} <span className="hidden sm:inline">samples</span>
    </div>
  );

  return (
    <Section
      id="samplers"
      eyebrow="Samplers"
      more={{ href: LINKS.samplingGuide, label: "Read the sampling guide" }}
      title="Pick training windows on the fly."
      lead={
        <>
          Windows aren't pre-cut chunks: the sampler draws them in continuous
          time, at fresh random offsets every epoch. A new window length is a
          one-argument change, not a new preprocessing run.
        </>
      }
    >
      {/* the samples it yields, on the recording */}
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
            className="flex grow flex-col sm:rounded-2xl sm:border sm:border-white/10 sm:bg-white/[0.02] sm:p-4"
          >
            {/* the signature line, with its one knob */}
            <div className="hidden items-center gap-x-5 gap-y-2 text-sm sm:flex sm:flex-wrap">
              <Signature windowLength={windowLength} />
              {slider("w-36 lg:w-44")}
              <div className="ml-auto">{counter}</div>
            </div>
            <div className="text-xs leading-4 sm:hidden">
              <div className="flex items-end justify-between gap-3">
                <Signature windowLength={windowLength} wrap />
                {counter}
              </div>
              {slider("-my-2.5 block h-11 w-full")}
            </div>

            {/* the recording, its splits, and the windows */}
            <div className="mt-1 flex grow flex-col sm:mt-4">
              <div className="relative h-3.5 sm:h-6">
                {SPLITS.map((s, i) => {
                  const train = s.name === "train";
                  return (
                    <div
                      key={i}
                      className="absolute top-0 flex h-full items-center justify-center overflow-hidden rounded-sm border font-mono text-[10px] sm:text-xs"
                      style={{
                        left: pct(s.start),
                        width: `calc(${pct(s.end - s.start)} - 2px)`,
                        color: train ? COLORS.irregular : "#9ca3af",
                        borderColor: train
                          ? withAlpha(COLORS.irregular, 0.5)
                          : "rgba(255,255,255,0.1)",
                        background: train
                          ? withAlpha(COLORS.irregular, 0.08)
                          : "rgba(255,255,255,0.03)",
                      }}
                    >
                      <span
                        className={
                          s.end - s.start < 6 ? "hidden sm:inline" : ""
                        }
                      >
                        {s.name}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* the raster, with this epoch's windows on top */}
              <div
                ref={visualRef}
                className="relative mt-1.5 grow sm:mt-2"
                style={{ minHeight: rasterHeight(size.width) }}
              >
                {session && (
                  <RasterBackdrop
                    session={session}
                    width={size.width}
                    height={size.height}
                  />
                )}
                {visible.map((w, i) => {
                  const latest = i === visible.length - 1 && !reduced;
                  return (
                    <div
                      key={`${epoch}-${i}`}
                      className="absolute top-0 h-full animate-pop-in rounded-[3px] border"
                      style={{
                        left: pct(w.start),
                        width: `max(2px, calc(${pct(w.end - w.start)} - 1px))`,
                        borderColor: withAlpha(
                          COLORS.irregular,
                          latest ? 1 : 0.7,
                        ),
                        background: withAlpha(
                          COLORS.irregular,
                          latest ? 0.45 : 0.24,
                        ),
                        boxShadow: latest
                          ? `0 0 18px ${withAlpha(COLORS.irregular, 0.55)}`
                          : undefined,
                      }}
                    />
                  );
                })}
              </div>

              {/* one row of windows per epoch (always room for all rows, so the
                  layout doesn't move as epochs pass); labels sit in the test
                  split, where no training windows go */}
              <div
                className="mt-2 flex flex-col justify-end gap-1"
                style={{ height: EPOCH_ROWS * 12 - 4 }}
              >
                {[...past, { epoch, windows: visible }].map((row) => {
                  const now = row.epoch === epoch;
                  return (
                    <div key={row.epoch} className="relative h-2">
                      {row.windows.map((w, i) => (
                        <div
                          key={i}
                          className="absolute inset-y-0 rounded-[1px]"
                          style={{
                            left: pct(w.start),
                            width: `max(1px, calc(${pct(w.end - w.start)} - 2px))`,
                            background: withAlpha(
                              COLORS.irregular,
                              now ? 0.8 : 0.3,
                            ),
                          }}
                        />
                      ))}
                      <span
                        className={`absolute right-0 top-1/2 -translate-y-1/2 font-mono text-[10px]/3 ${
                          now ? "text-gray-300" : "text-gray-600"
                        }`}
                      >
                        epoch {row.epoch + 1}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="mt-1.5 flex justify-between font-mono text-[11px]/[14px] text-gray-500 sm:mt-2">
                <span>0 s</span>
                <span>{DURATION} s</span>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </Section>
  );
}

export default SamplerDemo;
