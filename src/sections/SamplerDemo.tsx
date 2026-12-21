import { memo, useEffect, useMemo, useRef, useState } from "react";
import Code from "../components/Code";
import { Eyebrow, Lead, More, Slide, Title } from "../components/Section";
import {
  INK,
  TRIAL_FILL,
  TRIAL_LINE,
  WINDOW_TINT,
  withAlpha,
} from "../lib/colors";
import { LINKS } from "../lib/content";
import {
  setupCanvas,
  TALL,
  useMediaQuery,
  useElementWidth,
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
const HOLD_MS = 2200; // pause on a finished epoch before moving on

// Lanes: a label column, then the data. The splits row uses the same grid
// (with a transparent border) so its columns line up with the data.
const LANE_GRID =
  "grid grid-cols-1 gap-x-3 border-[1.5px] px-2.5 sm:grid-cols-[138px_minmax(0,1fr)]";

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
  { cls: string; split: "train" | "test" | null; blurb: string }
> = {
  random: {
    cls: "RandomFixedWindowSampler",
    split: "train",
    blurb:
      "For training: windows tile the train split from a random offset, in shuffled order. Every epoch gets new offsets and a new order.",
  },
  sequential: {
    cls: "SequentialFixedWindowSampler",
    split: "test",
    blurb: "For evaluation: windows tile the test split, in order.",
  },
  trial: {
    cls: "TrialSampler",
    split: null,
    blurb: "One sample per trial, whatever its length, in shuffled order.",
  },
};
const KINDS = Object.keys(SAMPLERS) as Kind[];

// The demo plays these in a loop: each sampler, then again with a longer window.
const PROGRAM: { kind: Kind; windowLength: number }[] = [
  { kind: "random", windowLength: 1 },
  { kind: "sequential", windowLength: 1 },
  { kind: "trial", windowLength: 1 },
  { kind: "random", windowLength: 2 },
  { kind: "sequential", windowLength: 2 },
  { kind: "trial", windowLength: 2 },
];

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

function samplerCode(kind: Kind, windowLength: number) {
  const head = `dataset = PerichMillerPopulation2018(
    recording_ids=["${RECORDING_ID}"],
)
`;
  const tail = `loader = DataLoader(
    dataset, sampler=sampler, batch_size=32, collate_fn=collate
)`;
  if (kind === "trial") {
    return `${head}trials = {
    rid: dataset.get_recording(rid).trials
    for rid in dataset.recording_ids
}
sampler = TrialSampler(sampling_intervals=trials, shuffle=True)
${tail}`;
  }
  return `${head}sampler = ${SAMPLERS[kind].cls}(
    sampling_intervals=dataset.get_sampling_intervals("${SAMPLERS[kind].split}"),
    window_length=${windowLength.toFixed(1)},
)
${tail}`;
}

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
    if (!ref.current || width === 0) return;
    const ctx = setupCanvas(ref.current, width, height);
    if (!ctx) return;
    const rows = 4; // of the session's units
    const rowH = height / rows;
    ctx.fillStyle = "#30343b"; // fine dark ticks, as on the multi-dataset wall
    session.spikes!.slice(0, rows).forEach((times, r) => {
      // Every other spike, so the raster stays a light texture under the
      // windows (the data is synthetic either way).
      times.forEach((t, k) => {
        if (k % 2) return;
        ctx.fillRect(
          Math.round((t / DURATION) * width),
          Math.round(r * rowH + rowH * 0.22),
          1,
          Math.max(1, Math.round(rowH * 0.56)),
        );
      });
    });
  }, [session, width, height]);
  return <canvas ref={ref} aria-hidden className="absolute inset-0" />;
});

function SamplerDemo() {
  const [nearRef, near] = useInView<HTMLDivElement>({
    once: true,
    rootMargin: "600px",
  });
  const [viewRef, animate, reduced] = useShouldAnimate<HTMLDivElement>({
    threshold: 0.3,
  });
  const [plotRef, width] = useElementWidth<HTMLDivElement>();
  const tall = useMediaQuery(TALL);
  const session = useMemo(
    () => (near ? makeSession("spikes", 3, DURATION) : null),
    [near],
  );

  const [program, setProgram] = useState(0);
  const [epoch, setEpoch] = useState(0);
  // Start with a few windows already emitted, so the log is never empty.
  const [emitted, setEmitted] = useState(6);
  const holdMs = useRef(0);
  const { kind, windowLength } = PROGRAM[program];

  const windows = useMemo(
    () => computeWindows(kind, windowLength, epoch),
    [kind, windowLength, epoch],
  );
  const tickMs = Math.round(Math.min(320, Math.max(90, 6000 / windows.length)));

  useInterval(
    () => {
      if (emitted < windows.length) {
        setEmitted((e) => e + 1);
        return;
      }
      holdMs.current += tickMs;
      if (holdMs.current >= HOLD_MS) {
        holdMs.current = 0;
        setEmitted(0);
        setEpoch((e) => e + 1);
        setProgram((p) => (p + 1) % PROGRAM.length);
      }
    },
    animate ? tickMs : null,
  );

  const choose = (k: Kind) => {
    holdMs.current = 0;
    setEmitted(0);
    setProgram(PROGRAM.findIndex((p) => p.kind === k));
  };

  const shown = reduced ? windows.length : emitted;
  const visible = windows.slice(0, shown);
  // The last five windows the sampler yielded, across epochs, so the log
  // never empties when a new epoch starts.
  const logTail = useRef<{ w: Interval; key: string }[]>([]);
  const recent = visible.map((w, i) => ({
    w,
    key: `${program}-${epoch}-${i}`,
  }));
  const log = [...logTail.current, ...recent].slice(-5).reverse();
  useEffect(() => {
    if (recent.length >= 5) logTail.current = recent.slice(-5);
  });
  const split = SAMPLERS[kind].split;
  const pct = (t: number) => `${(t / DURATION) * 100}%`;
  const rasterH = width > 0 && width < 640 ? 40 : tall ? 48 : 40;

  const label = (name: string, type: string, color: string, inline = false) => (
    <div
      className={`font-mono leading-tight ${inline ? "flex items-baseline gap-2" : ""}`}
    >
      <div className="text-[12px] font-bold text-ink tall:text-[13px]">
        {name}
      </div>
      <div className="text-[11px]" style={{ color }}>
        {type}
      </div>
    </div>
  );

  return (
    <Slide id="samplers" align="top">
      <div ref={nearRef}>
        <div className="grid grid-cols-1 gap-x-12 gap-y-4 md:grid-cols-12 md:items-end">
          <div className="md:col-span-6">
            <Eyebrow>Samplers</Eyebrow>
            <Title>Pick training windows on the fly.</Title>
          </div>
          <div className="md:col-span-6">
            <Lead>
              Recordings are stored whole. While training runs, a sampler
              decides which windows to use: random windows for training, windows
              in order for evaluation, or one per trial. Trying a new window
              length is one argument, not a new preprocessing run.
            </Lead>
          </div>
        </div>

        <div
          ref={viewRef}
          className="mt-5 rounded-[12px] border-2 border-ink bg-box px-3 pt-2.5 pb-2.5 tall:mt-10 tall:pb-3 tall:px-3.5 tall:pt-3"
        >
          {/* which sampler is playing: a status line, not tabs */}
          <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1 px-1 font-mono text-[12px] sm:text-[13px]">
            <span className="text-faint tabular-nums">
              {KINDS.indexOf(kind) + 1} / {KINDS.length}
            </span>
            {KINDS.map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={kind === k}
                onClick={() => choose(k)}
                className={`cursor-pointer transition-colors duration-300 ${
                  kind === k
                    ? "font-bold text-ink"
                    : "text-faint hover:text-mute"
                }`}
              >
                {SAMPLERS[k].cls}
              </button>
            ))}
            <span className="ml-auto hidden text-[12px] text-mute tabular-nums sm:inline">
              epoch {epoch + 1} · {shown}/{windows.length} windows
            </span>
          </div>
          <p className="mt-1 min-h-10 px-1 text-[13px] text-mute sm:min-h-0 tall:text-[14px]">
            {SAMPLERS[kind].blurb}
          </p>

          <div className="mt-2.5 tall:mt-3">
            {/* splits, aligned with the data column of the lanes below */}
            <div className={`${LANE_GRID} border-transparent`}>
              <div className="hidden items-center font-mono text-[12px] text-mute sm:flex">
                splits
              </div>
              <div className="relative h-6">
                {SPLITS.map((s, i) => {
                  const active = split === s.name;
                  return (
                    <div
                      key={i}
                      className="absolute top-0 flex h-full items-center px-1.5 font-mono text-[10px] transition-colors duration-500 sm:text-[11px]"
                      style={{
                        left: pct(s.start),
                        width: `calc(${pct(s.end - s.start)} - 3px)`,
                        color: active ? INK : "#8b919b",
                        borderTop: active
                          ? `2px solid ${INK}`
                          : "1.5px solid #c9cdd3",
                        fontWeight: active ? 700 : 400,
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
            </div>

            {/* the recording, with the sampled windows on top */}
            <div
              className={`${LANE_GRID} mt-1 rounded-[6px] border-ink bg-irregular py-2`}
            >
              <div className="hidden items-center sm:flex">
                {label("spikes", "IrregularTimeSeries", "#a07400")}
              </div>
              <div
                ref={plotRef}
                className="relative"
                style={{ height: rasterH }}
              >
                {session && (
                  <RasterBackdrop
                    session={session}
                    width={width}
                    height={rasterH}
                  />
                )}
                {visible.map((w, i) => {
                  const latest = i === visible.length - 1 && !reduced;
                  return (
                    <div
                      key={`${program}-${epoch}-${i}`}
                      className="absolute -top-[7px] -bottom-[7px] mix-blend-multiply transition-[background-color,border-color] duration-700"
                      style={{
                        left: pct(w.start),
                        width: `max(2px, calc(${pct(w.end - w.start)} - 1px))`,
                        background: withAlpha(WINDOW_TINT, latest ? 0.6 : 0.32),
                        border: latest
                          ? `1.5px dashed ${INK}`
                          : `1px solid ${withAlpha("#b8901c", 0.45)}`,
                      }}
                    />
                  );
                })}
              </div>
            </div>

            {/* trials */}
            <div
              className={`${LANE_GRID} mt-1.5 rounded-[6px] border-ink bg-interval py-1.5`}
            >
              <div className="hidden items-center sm:flex">
                {label("trials", "Interval", "#c23a32", true)}
              </div>
              <div className="relative h-[26px]">
                {TRIALS.map((t, i) => (
                  <div
                    key={i}
                    className="absolute top-[5px] bottom-[5px] rounded-[2px] border transition-opacity duration-500"
                    style={{
                      left: pct(t.start),
                      width: pct(t.end - t.start),
                      background: TRIAL_FILL,
                      borderColor: TRIAL_LINE,
                      opacity: kind === "trial" ? 1 : 0.45,
                    }}
                  />
                ))}
              </div>
            </div>
            <div className={`${LANE_GRID} mt-1.5 border-transparent`}>
              <div className="hidden sm:block" />
              <div className="flex justify-between font-mono text-[11px] text-mute tabular-nums">
                <span>0</span>
                <span>one recording, synthetic data</span>
                <span>{DURATION} s</span>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 items-start gap-x-8 gap-y-4 tall:mt-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <Code
            code={samplerCode(kind, windowLength)}
            marks={[windowLength.toFixed(1), SAMPLERS[kind].cls]}
          />
          <div>
            <div className="font-mono text-[12px] font-bold text-ink">
              sampler yields
            </div>
            <div className="mt-2 flex flex-col gap-1 sm:min-h-[110px]">
              {log.map(({ w, key }, i) => (
                <div
                  key={key}
                  className={`font-mono text-[11px] sm:text-[12px] ${i === 0 ? "animate-slide-in" : ""}`}
                  style={{
                    opacity: 1 - i * 0.17,
                    animationDuration: `${Math.min(300, tickMs)}ms`,
                  }}
                >
                  <span className="text-ink">DatasetIndex</span>
                  <span className="text-mute">(</span>
                  <span className="text-[#4a5565]">"{RECORDING_ID}"</span>
                  <span className="text-mute tabular-nums">
                    ,{" "}
                    <span className="font-semibold text-ink">
                      {w.start.toFixed(2)}
                    </span>
                    ,{" "}
                    <span className="font-semibold text-ink">
                      {w.end.toFixed(2)}
                    </span>
                    )
                  </span>
                </div>
              ))}
            </div>
            <More href={LINKS.samplingGuide} className="mt-3">
              Read the sampling guide
            </More>
          </div>
        </div>
      </div>
    </Slide>
  );
}

export default SamplerDemo;
