import { useEffect, useMemo, useState } from "react";
import Code from "../components/Code";
import { C, Reveal, Section } from "../components/Section";
import { COLORS } from "../lib/colors";
import { useShouldAnimate } from "../lib/hooks";
import { makeSession, tracePoints, type Modality } from "../lib/synth";

const DURATION = 12;
const WINDOW = 2;
const SIGNALS = { spikes: "Spikes", calcium: "Calcium imaging", ieeg: "iEEG" };

interface Source {
  name: string;
  cls: string;
  modality: Modality;
  seed: number;
  splitType?: string;
}

const PERICH: Source = {
  name: "Perich",
  cls: "PerichMillerPopulation2018",
  modality: "spikes",
  seed: 11,
};

const KOCHI: Source = {
  name: "Kochi",
  cls: "KochiVisualNamingDS006914",
  splitType: "intrasession",
  modality: "ieeg",
  seed: 30,
};

const ALLEN: Source = {
  name: "Allen",
  cls: "AllenVisualCodingOphys2016",
  modality: "calcium",
  seed: 19,
};

const EXAMPLES: Record<string, Source[]> = {
  Spikes: [
    PERICH,
    {
      name: "Churchland",
      cls: "ChurchlandShenoyNeural2012",
      modality: "spikes",
      seed: 12,
    },
    {
      name: "O’Doherty",
      cls: "OdohertySabesNonhuman2017",
      modality: "spikes",
      seed: 13,
    },
  ],
  iEEG: [KOCHI],
  Calcium: [ALLEN],
  Combined: [PERICH, KOCHI, ALLEN],
};

// Show three recordings in each view, keeping the same time windows across modes.
const STARTS = [
  [2, 5, 8],
  [7, 3, 9],
  [4, 10, 1],
  [9, 5, 7],
  [1, 6, 3],
];

function drawSignal({ modality, seed }: Source, index: number) {
  const session = makeSession(modality, seed + index, DURATION);
  const rows = modality === "spikes" ? 8 : 3;
  const band = 60 / rows;
  return (
    <svg
      aria-hidden
      viewBox="0 0 600 60"
      preserveAspectRatio="none"
      className="size-full"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.1"
    >
      {session.spikes?.slice(0, rows).map((times, i) => (
        <path
          key={i}
          vectorEffect="non-scaling-stroke"
          d={Array.from(
            times,
            (t) =>
              `M${((t / DURATION) * 600).toFixed(1)} ${i * band + 1}v${band - 2}`,
          ).join("")}
        />
      ))}
      {session.traces?.slice(0, rows).map((trace, i) => (
        <polyline
          key={i}
          vectorEffect="non-scaling-stroke"
          points={tracePoints(
            trace,
            session.rate!,
            0,
            DURATION,
            600,
            i * band,
            band,
            600,
          )}
        />
      ))}
    </svg>
  );
}

function Recording({
  source,
  start,
  index,
  grouped,
}: {
  source: Source;
  start: number;
  index: number;
  grouped: boolean;
}) {
  const left = (start / DURATION) * 100;
  const width = (WINDOW / DURATION) * 100;
  const signal = useMemo(() => drawSignal(source, index), [source, index]);

  return (
    <div
      style={{ color: COLORS[source.modality], gridRow: index + 2 }}
      className="col-span-full grid grid-cols-subgrid"
    >
      <div
        className={`min-w-0 transition-none md:flex md:items-center ${grouped ? "pt-6.5 sm:pt-7.5 md:ml-36 md:pt-0" : ""}`}
      >
        {!grouped && (
          <div className="mb-1.5 flex flex-wrap items-baseline gap-x-2 md:mb-0 md:w-36 md:shrink-0 md:flex-col">
            <span className="text-sm font-semibold text-white sm:text-base">
              {source.name}
            </span>
            <span className="text-xs sm:text-sm">
              {SIGNALS[source.modality]}
            </span>
          </div>
        )}
        <div
          className="relative h-12 md:flex-1 overflow-hidden rounded-md bg-black/25 sm:h-16 [@media(max-height:740px)]:sm:h-14"
          aria-hidden
        >
          <div className="absolute inset-y-1 w-full opacity-30">{signal}</div>
          <div
            className="absolute inset-y-1 w-full transition-[clip-path] duration-900 ease-in-out"
            style={{ clipPath: `inset(0 ${100 - left - width}% 0 ${left}%)` }}
          >
            {signal}
          </div>
          <div
            className="absolute inset-y-0 rounded border border-current bg-current/10 transition-[left] duration-900 ease-in-out"
            style={{ left: `${left}%`, width: `${width}%` }}
          />
        </div>
      </div>

      <div
        className="flex items-center px-1.5 pt-6 opacity-70 sm:px-4 md:pt-0"
        aria-hidden
      >
        <span className="h-px flex-1 bg-current" />
        <span className="-ml-1.5 size-1.5 rotate-45 border-t border-r border-current" />
      </div>

      {/* Pan a magnified copy of the recording in sync with its selection. */}
      <div className="flex min-w-0 flex-col-reverse items-center justify-center gap-2 px-2 sm:px-4 md:flex-row md:gap-3">
        <div className="h-10 w-full min-w-0 overflow-hidden sm:h-12">
          <div
            className="h-full transition-transform duration-900 ease-in-out"
            style={{
              width: `${(DURATION / WINDOW) * 100}%`,
              transform: `translateX(-${left}%)`,
            }}
          >
            {signal}
          </div>
        </div>
        <span className="shrink-0 font-mono text-[11px] text-gray-300 sm:text-xs md:w-16 md:text-right">
          {start}–{start + WINDOW} s
        </span>
      </div>
    </div>
  );
}

function exampleCode(datasets: Source[]) {
  const classes = datasets.map((s) => s.cls);
  const args = (s: Source) =>
    s.splitType ? `root, split_type="${s.splitType}"` : "root";
  const nested = datasets.length > 1;
  const dataset = nested
    ? `NestedDataset(
    [
${datasets.map((s) => `        ${s.cls}(${args(s)}),`).join("\n")}
    ],
    transform=to_model_inputs,
)`
    : `${classes[0]}(
    ${args(datasets[0])},
    transform=to_model_inputs,
)`;
  if (nested) classes.unshift("NestedDataset");

  return `from torch.utils.data import DataLoader
from torch_brain.batching import collate
from torch_brain.datasets import (
${classes.map((name) => `    ${name},`).join("\n")}
)
from torch_brain.samplers import RandomFixedWindowSampler

root = "data/processed"
dataset = ${dataset}
sampler = RandomFixedWindowSampler(
    sampling_intervals=dataset.get_sampling_intervals("train"),
    window_length=${WINDOW}.0,
)
loader = DataLoader(
    dataset, sampler=sampler, batch_size=${STARTS[0].length}, collate_fn=collate
)`;
}

function PipelineDemo() {
  const [example, setExample] = useState("Combined");
  const [batch, setBatch] = useState(0);
  const [plotRef, animate] = useShouldAnimate<HTMLDivElement>();

  // Hold the current windows for a full cycle after a change of modality.
  useEffect(() => {
    if (!animate) return;
    const timer = window.setInterval(() => {
      setBatch((n) => (n + 1) % STARTS.length);
    }, 3200);
    return () => window.clearInterval(timer);
  }, [animate, example]);

  const datasets = EXAMPLES[example];
  const sharedSource = datasets.length === 1 ? datasets[0] : null;
  const starts = STARTS[batch];

  return (
    <Section
      id="multi-dataset"
      eyebrow="Multi-dataset training"
      title="Many datasets. One DataLoader."
      className="pt-[clamp(2rem,calc(50svh-21rem),5rem)]! sm:pt-[clamp(2rem,calc(50svh-21rem),7rem)]!"
      lead={
        <>
          With <C>NestedDataset</C>, one sampler can draw windows from several
          datasets. Train on spikes from different labs or mix spikes, iEEG and
          calcium imaging in one batch.
        </>
      }
    >
      <Reveal className="[@media(max-height:840px)]:-mt-5">
        <div className="rounded-2xl border border-white/10 bg-white/[0.02]">
          <div
            role="group"
            aria-label="Recording modalities"
            className="flex justify-around border-b border-white/[0.08] px-2 sm:justify-start sm:gap-6 sm:px-6"
          >
            {Object.keys(EXAMPLES).map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={name === example}
                onClick={() => setExample(name)}
                className="-mb-px cursor-pointer border-b-2 border-transparent px-1 py-3 text-xs font-medium text-gray-400 transition-colors hover:text-white aria-pressed:border-flame aria-pressed:text-flame sm:py-4 sm:text-sm"
              >
                {name}
              </button>
            ))}
          </div>

          <div
            ref={plotRef}
            className="grid grid-cols-[minmax(0,1fr)_10%_27%] gap-y-4 p-3 sm:px-6 sm:py-5"
          >
            <div className="flex items-center text-xs font-medium text-gray-400 sm:text-sm">
              <span className="hidden w-36 md:block">
                {sharedSource ? "Dataset" : "Datasets"}
              </span>
              <span>{WINDOW}-second windows</span>
            </div>
            <div className="col-start-3 text-center text-xs font-medium text-gray-400 sm:text-sm">
              One batch
            </div>
            <div
              aria-hidden
              className="col-start-3 row-start-2 row-end-5 -my-2 rounded-xl border border-white/15 bg-white/[0.03]"
            />
            {sharedSource && (
              <div
                className="col-start-1 row-start-2 row-end-5 flex items-baseline gap-2 md:w-32 md:items-center md:justify-between"
                style={{ color: COLORS[sharedSource.modality] }}
              >
                <div className="flex items-baseline gap-x-2 md:flex-col">
                  <span className="text-sm font-semibold text-white sm:text-base">
                    {sharedSource.name}
                  </span>
                  <span className="text-xs sm:text-sm">
                    {starts.length} recordings
                  </span>
                </div>
                <span
                  aria-hidden
                  className="hidden w-2 self-stretch rounded-l-md border-y border-l border-current opacity-50 md:block"
                />
              </div>
            )}
            {starts.map((start, i) => (
              <Recording
                key={i}
                index={i}
                source={sharedSource ?? datasets[i]}
                start={start}
                grouped={!!sharedSource}
              />
            ))}
            <div
              aria-hidden
              className="col-start-1 -mt-2 flex justify-between font-mono text-[11px] text-gray-400 md:ml-36"
            >
              <span>0 s</span>
              <span>{DURATION / 2} s</span>
              <span>{DURATION} s</span>
            </div>
          </div>

          <details className="group border-t border-white/[0.08]">
            <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-3 text-sm font-medium text-gray-300 hover:text-white sm:px-6">
              <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                className="transition-transform group-open:rotate-90"
                aria-hidden
              >
                <path d="m6 3 5 5-5 5" />
              </svg>
              Python example
            </summary>
            <div className="grid grid-cols-1 gap-5 px-3 pb-4 sm:px-6 sm:pb-6 lg:grid-cols-[minmax(0,1.7fr)_1fr]">
              <Code title="train.py" code={exampleCode(datasets)} />
              <div className="space-y-4 text-sm/6 text-gray-300 sm:text-base/7">
                {datasets.length > 1 ? (
                  <p>
                    <C>NestedDataset</C> prefixes each recording ID with its
                    dataset name. That lets one sampler pick windows across all
                    three datasets.
                  </p>
                ) : (
                  <p>
                    These three recordings come from the {datasets[0].name}{" "}
                    dataset. Switch to Combined to see how <C>NestedDataset</C>{" "}
                    extends the same sampler to multiple datasets.
                  </p>
                )}
                <p>
                  Define <C>to_model_inputs</C> to convert each signal into the
                  input format your model expects. Then <C>collate</C> groups
                  those inputs into batches.
                </p>
                <p>
                  The diagram shows one window per recording. With random
                  sampling, several windows can come from the same recording.
                </p>
              </div>
            </div>
          </details>
        </div>
      </Reveal>
    </Section>
  );
}

export default PipelineDemo;
