import { memo, useEffect, useMemo, useRef, useState } from "react";
import Code from "../components/Code";
import { C, Reveal, Section } from "../components/Section";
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
  const head = `from torch.utils.data import DataLoader
from torch_brain.batching import collate
from torch_brain.datasets import PerichMillerPopulation2018
from torch_brain.samplers import ${SAMPLERS[kind].cls}

dataset = PerichMillerPopulation2018(
    recording_ids=["${RECORDING_ID}"],
)
`;
  const tail = `loader = DataLoader(
    dataset, sampler=sampler, collate_fn=collate, batch_size=32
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
    window_length=${windowLength.toFixed(2)},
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
  const log = visible.slice(-5).reverse();
  const split = SAMPLERS[kind].split;
  const pct = (t: number) => `${(t / DURATION) * 100}%`;
  const rasterH = width > 0 && width < 640 ? 64 : 84;

  return (
    <Section
      id="samplers"
      eyebrow="Samplers"
      more={{ href: LINKS.samplingGuide, label: "Read the sampling guide" }}
      title="Pick training windows on the fly."
      lead={
        <>
          A <span className="font-mono text-white">torch_brain</span> dataset is
          indexed by <C>DatasetIndex(recording_id, start, end)</C>, not by an
          integer. Samplers choose the windows at training time, so a new window
          length is a one-argument change, not a new preprocessing run.
        </>
      }
    >
      <div ref={nearRef}>
        <Reveal>
          {/* controls */}
          <div
            className="flex flex-wrap items-center gap-2"
            role="tablist"
            aria-label="Sampler"
          >
            {KINDS.map((k) => (
              <button
                key={k}
                role="tab"
                aria-selected={kind === k}
                onClick={() => {
                  setKind(k);
                  restart();
                }}
                className={`rounded-lg border px-3 py-2 font-mono text-xs transition sm:text-sm ${
                  kind === k
                    ? "border-irregular/60 bg-irregular/10 text-irregular"
                    : "border-white/10 bg-white/[0.03] text-gray-300 hover:bg-white/[0.07]"
                }`}
              >
                {SAMPLERS[k].cls}
              </button>
            ))}
          </div>
          <p className="mt-3 min-h-12 text-gray-300 sm:min-h-0">
            {SAMPLERS[kind].blurb}
          </p>

          <div
            ref={viewRef}
            className="mt-5 rounded-2xl border border-white/10 bg-white/[0.02] p-3 sm:p-5"
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
              <label
                className={`flex items-center gap-3 text-sm ${kind === "trial" ? "text-gray-600" : "text-gray-300"}`}
              >
                <span className="font-mono">window_length</span>
                <input
                  type="range"
                  min={0.25}
                  max={3}
                  step={0.25}
                  value={windowLength}
                  disabled={kind === "trial"}
                  onChange={(e) => {
                    setWindowLength(Number(e.target.value));
                    restart();
                  }}
                  className="w-32 accent-[#bef264] sm:w-44"
                />
                <span className="w-12 font-mono text-irregular">
                  {kind === "trial" ? "n/a" : `${windowLength.toFixed(2)}s`}
                </span>
              </label>
              <div className="font-mono text-xs text-gray-400">
                epoch <span className="text-gray-100">{epoch + 1}</span> ·{" "}
                <span className="text-gray-100">{shown}</span>/{windows.length}{" "}
                samples
              </div>
            </div>

            <div ref={plotRef} className="relative">
              {/* splits */}
              <div className="relative h-6">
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

              {/* recording, with the sampled windows on top */}
              <div className="relative mt-2" style={{ height: rasterH }}>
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

              {/* trials */}
              <div className="relative mt-2 h-3">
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
              <div className="mt-2 flex justify-between font-mono text-[11px] text-gray-500">
                <span>0 s</span>
                <span className="text-interval/80">trials</span>
                <span>{DURATION} s</span>
              </div>
            </div>
          </div>
        </Reveal>

        <div className="mt-4 grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
          <Reveal className="lg:order-2">
            <div className="rounded-xl border border-white/10 bg-[#121212] p-4">
              <div className="font-mono text-xs text-gray-400">
                sampler yields
              </div>
              <div className="mt-3 flex min-h-[118px] flex-col gap-1.5">
                {log.map((w, i) => (
                  <div
                    key={`${kind}-${epoch}-${shown - i}`}
                    className={`flex min-w-0 font-mono text-[11px] sm:text-xs ${i === 0 ? "animate-slide-in" : ""}`}
                    style={{
                      opacity: 1 - i * 0.17,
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
            </div>
          </Reveal>
          <Reveal delay={120} className="lg:order-1">
            <Code title="train.py" code={samplerCode(kind, windowLength)} />
          </Reveal>
        </div>
      </div>
    </Section>
  );
}

export default SamplerDemo;
