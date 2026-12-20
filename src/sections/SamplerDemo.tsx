import { memo, useEffect, useMemo, useRef, useState } from "react";
import Code from "../components/Code";
import { C, Eyebrow, Lead, More, Slide, Title } from "../components/Section";
import { COLORS, withAlpha } from "../lib/colors";
import { LINKS } from "../lib/content";
import {
  setupCanvas,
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
    const rowH = height / session.rows;
    ctx.fillStyle = withAlpha(COLORS.irregular, 0.62);
    session.spikes!.forEach((times, r) => {
      times.forEach((t) => {
        ctx.fillRect(
          Math.round((t / DURATION) * width),
          Math.round(r * rowH + 1),
          1,
          Math.max(1, Math.round(rowH - 2)),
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
  const session = useMemo(
    () => (near ? makeSession("spikes", 3, DURATION) : null),
    [near],
  );

  const [program, setProgram] = useState(0);
  const [epoch, setEpoch] = useState(0);
  const [emitted, setEmitted] = useState(0);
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
  const log = visible.slice(-5).reverse();
  const split = SAMPLERS[kind].split;
  const pct = (t: number) => `${(t / DURATION) * 100}%`;
  const rasterH = width > 0 && width < 640 ? 64 : 80;

  return (
    <Slide id="samplers" align="top">
      <div ref={nearRef}>
        <div className="grid grid-cols-1 gap-x-12 gap-y-4 md:grid-cols-12 md:items-start">
          <div className="md:col-span-6">
            <Eyebrow>Samplers</Eyebrow>
            <Title>Pick training windows on the fly.</Title>
          </div>
          <div className="md:col-span-6">
            <Lead>
              A dataset is indexed by{" "}
              <C>DatasetIndex(recording_id, start, end)</C>, not by an integer.
              Samplers choose the windows at training time, so a new window
              length is a one-argument change, not a new preprocessing run.
            </Lead>
          </div>
        </div>

        <div ref={viewRef} className="mt-8 tall:mt-12">
          {/* which sampler is playing: a status line, not tabs */}
          <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1 border-b border-white/[0.1] pb-2 font-mono text-xs sm:text-[13px]">
            <span className="text-gray-500 tabular-nums">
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
                    ? "text-white"
                    : "text-gray-600 hover:text-gray-400"
                }`}
              >
                {SAMPLERS[k].cls}
              </button>
            ))}
            <span className="ml-auto hidden text-xs text-gray-500 tabular-nums sm:inline">
              epoch {epoch + 1} · {shown}/{windows.length} windows
            </span>
          </div>
          <p className="mt-3 min-h-12 text-sm text-gray-400 sm:min-h-0">
            {SAMPLERS[kind].blurb}
          </p>

          <div ref={plotRef} className="relative mt-4">
            {/* splits */}
            <div className="relative h-5">
              {SPLITS.map((s, i) => {
                const active = split === s.name;
                return (
                  <div
                    key={i}
                    className="absolute top-0 flex h-full items-center border-t px-1.5 font-mono text-[10px] transition-colors duration-500 sm:text-[11px]"
                    style={{
                      left: pct(s.start),
                      width: `calc(${pct(s.end - s.start)} - 3px)`,
                      color: active ? "#f3f4f6" : "#6b7280",
                      borderColor: active
                        ? "rgba(255,255,255,0.7)"
                        : "rgba(255,255,255,0.15)",
                    }}
                  >
                    <span
                      className={s.end - s.start < 6 ? "hidden sm:inline" : ""}
                    >
                      {s.name}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* recording, with the sampled windows on top */}
            <div className="relative mt-1" style={{ height: rasterH }}>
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
                    className="absolute -top-1 -bottom-1 border transition-colors duration-700"
                    style={{
                      left: pct(w.start),
                      width: `max(2px, calc(${pct(w.end - w.start)} - 1px))`,
                      borderColor: `rgba(255,255,255,${latest ? 0.95 : 0.35})`,
                      background: `rgba(255,255,255,${latest ? 0.16 : 0.06})`,
                    }}
                  />
                );
              })}
            </div>

            {/* trials */}
            <div className="relative mt-2 h-2.5">
              {TRIALS.map((t, i) => (
                <div
                  key={i}
                  className="absolute top-0 h-full transition-opacity duration-500"
                  style={{
                    left: pct(t.start),
                    width: pct(t.end - t.start),
                    background: COLORS.interval,
                    opacity: kind === "trial" ? 0.9 : 0.35,
                  }}
                />
              ))}
            </div>
            <div className="mt-2 flex justify-between border-t border-white/20 pt-1 font-mono text-[11px] text-gray-500">
              <span>0</span>
              <span>
                <span className="hidden sm:inline">
                  <span className="text-irregular">spikes</span> ·{" "}
                  <span className="text-interval">trials</span> · one
                  recording,{" "}
                </span>
                synthetic data
              </span>
              <span>{DURATION} s</span>
            </div>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 items-start gap-x-8 gap-y-4 tall:mt-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <Code
            code={samplerCode(kind, windowLength)}
            marks={[windowLength.toFixed(1), SAMPLERS[kind].cls]}
          />
          <div>
            <div className="font-mono text-[11px] text-gray-500">
              sampler yields
            </div>
            <div className="mt-2 flex min-h-[110px] flex-col gap-1">
              {log.map((w, i) => (
                <div
                  key={`${program}-${epoch}-${shown - i}`}
                  className={`font-mono text-[11px] sm:text-xs ${i === 0 ? "animate-slide-in" : ""}`}
                  style={{
                    opacity: 1 - i * 0.18,
                    animationDuration: `${Math.min(300, tickMs)}ms`,
                  }}
                >
                  <span className="text-gray-300">DatasetIndex</span>
                  <span className="text-gray-500">(</span>
                  <span className="text-[#c6bfa6]">"{RECORDING_ID}"</span>
                  <span className="text-gray-500 tabular-nums">
                    , <span className="text-white">{w.start.toFixed(2)}</span>,{" "}
                    <span className="text-white">{w.end.toFixed(2)}</span>)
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
