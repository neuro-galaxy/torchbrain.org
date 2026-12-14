import { memo, useEffect, useMemo, useRef, useState } from "react";
import { C, Reveal, Section } from "../components/Section";
import { COLORS, withAlpha } from "../lib/colors";
import { LINKS } from "../lib/content";
import {
  setupCanvas,
  useGrowingVisual,
  useInView,
  useInterval,
  useShouldAnimate,
} from "../lib/hooks";
import { mulberry32, uniform } from "../lib/random";
import {
  randomFixedWindows,
  sequentialFixedWindows,
  trialWindows,
} from "../lib/samplers";
import { makeSession, type Interval, type Session } from "../lib/synth";

const DURATION = 60;
const RECORDING_ID = "c_20160914_center_out_reaching";

const SPLITS: (Interval & { name: "train" | "valid" | "test" })[] = [
  { name: "train", start: 0, end: 13 },
  { name: "valid", start: 13, end: 17 },
  { name: "train", start: 17, end: 31 },
  { name: "valid", start: 31, end: 35 },
  { name: "train", start: 35, end: 47 },
  { name: "test", start: 47, end: 60 },
];

const TRIALS: Interval[] = (() => {
  const rng = mulberry32(17);
  const out: Interval[] = [];
  let t = uniform(rng, 0.3, 0.8);
  while (true) {
    const len = uniform(rng, 0.9, 2.1);
    if (t + len > DURATION - 0.2) break;
    out.push({ start: t, end: t + len });
    t += len + uniform(rng, 0.35, 1.0);
  }
  return out;
})();

type Kind = "random" | "sequential" | "trial";

const SAMPLERS: Record<
  Kind,
  {
    cls: string;
    /** A short name, for the tabs on small screens. */
    short: string;
    split: "train" | "test" | null;
    blurb: string;
    /** More of the blurb, for screens with room for it. */
    more?: string;
  }
> = {
  random: {
    cls: "RandomFixedWindowSampler",
    short: "Random",
    split: "train",
    blurb:
      "For training: windows tile the train split from a random offset, in shuffled order.",
    more: "Every epoch gets new offsets and a new order.",
  },
  sequential: {
    cls: "SequentialFixedWindowSampler",
    short: "Sequential",
    split: "test",
    blurb: "For evaluation: windows tile the test split, in order.",
  },
  trial: {
    cls: "TrialSampler",
    short: "Trial",
    split: null,
    blurb: "One sample per trial, whatever its length, in shuffled order.",
  },
};
const KINDS = Object.keys(SAMPLERS) as Kind[];

function computeWindows(
  kind: Kind,
  windowLength: number,
  epoch: number,
): Interval[] {
  const rng = mulberry32(1000 + epoch * 7 + KINDS.indexOf(kind));
  if (kind === "trial") return trialWindows(TRIALS, rng);
  const intervals = SPLITS.filter((s) => s.name === SAMPLERS[kind].split);
  return kind === "random"
    ? randomFixedWindows(intervals, windowLength, rng)
    : sequentialFixedWindows(intervals, windowLength);
}

// The raster's base height, on [mobile, desktop], and how much taller it may
// grow to fill spare height.
const RASTER_H: [number, number] = [52, 64];
const MAX_SCALE: [number, number] = [2.25, 2];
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

/** The sampler's constructor call, e.g. `TrialSampler(..., shuffle=True)`. */
function Signature({
  kind,
  windowLength,
  wrap = false,
}: {
  kind: Kind;
  windowLength: number;
  /** Put the arguments on a second line. */
  wrap?: boolean;
}) {
  const args =
    kind === "trial" ? (
      <>
        shuffle=<span className="text-orange-300">True</span>
      </>
    ) : (
      <>
        window_length=
        <span className="text-irregular tabular-nums">
          {windowLength.toFixed(2)}
        </span>
      </>
    );
  return (
    <code className="font-mono whitespace-pre text-gray-300">
      <span className="text-sky-300">{SAMPLERS[kind].cls}</span>
      <span className="text-gray-500">(</span>
      {wrap && "\n  "}
      <span className="text-gray-500">..., </span>
      {args}
      <span className="text-gray-500">)</span>
    </code>
  );
}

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

  const [kind, setKind] = useState<Kind>("random");
  const [windowLength, setWindowLength] = useState(1);
  const [epoch, setEpoch] = useState(0);
  const [emitted, setEmitted] = useState(0);
  const holdMs = useRef(0);

  const windows = useMemo(
    () => computeWindows(kind, windowLength, epoch),
    [kind, windowLength, epoch],
  );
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

  const restart = () => {
    holdMs.current = 0;
    setEmitted(0);
    setEpoch(0);
  };

  const shown = reduced ? windows.length : emitted;
  const visible = windows.slice(0, shown);
  const log = visible.slice(-2).reverse();
  const split = SAMPLERS[kind].split;
  const pct = (t: number) => `${(t / DURATION) * 100}%`;
  const noWindow = kind === "trial";

  const slider = (className: string) => (
    <input
      type="range"
      min={0.25}
      max={3}
      step={0.25}
      value={windowLength}
      disabled={noWindow}
      aria-label="window_length"
      aria-valuetext={
        noWindow ? "not used by TrialSampler" : `${windowLength} seconds`
      }
      onChange={(e) => {
        setWindowLength(Number(e.target.value));
        restart();
      }}
      className={`cursor-pointer accent-[#bef264] transition-opacity disabled:cursor-not-allowed disabled:opacity-30 ${className}`}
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
          A <span className="font-mono text-white">torch_brain</span> dataset is
          indexed by <C>DatasetIndex(recording_id, start, end)</C>, so a new
          window length is a one-argument change, not a new preprocessing run.
        </>
      }
    >
      {/* which sampler */}
      <Reveal>
        <div
          className="grid grid-cols-3 md:flex md:flex-wrap md:gap-2"
          role="tablist"
          aria-label="Sampler"
        >
          {KINDS.map((k, i) => (
            <button
              key={k}
              role="tab"
              aria-selected={kind === k}
              aria-label={SAMPLERS[k].cls}
              onClick={() => {
                setKind(k);
                restart();
              }}
              // A segmented control on small screens, separate tabs on md+.
              className={`h-11 border font-mono text-[13px] transition first:rounded-l-lg last:rounded-r-lg sm:text-sm md:ml-0 md:h-auto md:rounded-lg md:px-3 md:py-2 md:text-sm ${
                i > 0 ? "-ml-px" : ""
              } ${
                kind === k
                  ? "relative border-irregular/60 bg-irregular/10 text-irregular"
                  : "border-white/10 bg-white/[0.03] text-gray-300 hover:bg-white/[0.07]"
              }`}
            >
              <span className="md:hidden">{SAMPLERS[k].short}</span>
              <span className="hidden md:inline">{SAMPLERS[k].cls}</span>
            </button>
          ))}
        </div>
        <p className="mt-1.5 min-h-10 text-sm text-gray-300 sm:mt-3 sm:min-h-0 sm:text-base">
          {SAMPLERS[kind].blurb}
          {SAMPLERS[kind].more && (
            <span className="hidden sm:inline"> {SAMPLERS[kind].more}</span>
          )}
        </p>
      </Reveal>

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
              <Signature kind={kind} windowLength={windowLength} />
              {slider("w-36 lg:w-44")}
            </div>
            <div className="text-xs leading-4 sm:hidden">
              <div className="flex items-end justify-between gap-3">
                <Signature kind={kind} windowLength={windowLength} wrap />
                {counter}
              </div>
              {slider("-my-2.5 block h-11 w-full")}
            </div>

            {/* the recording, its splits and trials */}
            <div className="mt-1 flex grow flex-col sm:mt-4">
              <div className="relative h-3.5 sm:h-6">
                {SPLITS.map((s, i) => {
                  const active = split === s.name;
                  return (
                    <div
                      key={i}
                      className="absolute top-0 flex h-full items-center justify-center overflow-hidden rounded-sm border font-mono text-[10px] transition-colors sm:text-xs"
                      style={{
                        left: pct(s.start),
                        width: `calc(${pct(s.end - s.start)} - 2px)`,
                        color: active ? COLORS.irregular : "#9ca3af",
                        borderColor: active
                          ? withAlpha(COLORS.irregular, 0.5)
                          : "rgba(255,255,255,0.1)",
                        background: active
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

              {/* the raster, with the sampled windows on top */}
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
                      key={`${kind}-${epoch}-${i}`}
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

              <div className="relative mt-1.5 h-2.5 sm:mt-2 sm:h-3">
                {TRIALS.map((t, i) => (
                  <div
                    key={i}
                    className="absolute top-0 h-full rounded-sm transition-opacity"
                    style={{
                      left: pct(t.start),
                      width: pct(t.end - t.start),
                      background: COLORS.interval,
                      opacity: kind === "trial" ? 0.9 : 0.4,
                    }}
                  />
                ))}
              </div>
              <div className="mt-0.5 flex justify-between font-mono text-[11px]/[14px] text-gray-500 sm:mt-1.5">
                <span>0 s</span>
                <span className="text-interval/80">trials</span>
                <span>{DURATION} s</span>
              </div>
            </div>

            {/* what the sampler yields */}
            <div className="mt-3 hidden items-start gap-4 border-t border-white/[0.06] pt-3 font-mono text-xs sm:flex">
              <span className="shrink-0 text-gray-500">sampler yields</span>
              <div className="flex min-h-10 min-w-0 grow flex-col gap-1">
                {log.map((w, i) => (
                  <div
                    key={`${kind}-${epoch}-${shown - i}`}
                    className={`flex min-w-0 ${i === 0 ? "animate-slide-in" : ""}`}
                    style={{
                      opacity: i === 0 ? 1 : 0.5,
                      animationDuration: `${Math.min(350, tickMs)}ms`,
                    }}
                  >
                    <span className="shrink-0 text-sky-300">DatasetIndex</span>
                    <span className="shrink-0 text-gray-400">(</span>
                    <span className="truncate text-amber-200">
                      "{RECORDING_ID}"
                    </span>
                    <span className="shrink-0 whitespace-pre text-gray-400">
                      ,{" "}
                      <span className="text-orange-300">
                        {w.start.toFixed(2)}
                      </span>
                      ,{" "}
                      <span className="text-orange-300">
                        {w.end.toFixed(2)}
                      </span>
                      )
                    </span>
                  </div>
                ))}
              </div>
              <div className="shrink-0">{counter}</div>
            </div>
          </div>
        </Reveal>
      </div>
    </Section>
  );
}

export default SamplerDemo;
