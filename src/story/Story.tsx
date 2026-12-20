import { useEffect, useMemo, useRef, type ReactNode } from "react";
import Code from "../components/Code";
import CopyCommand from "../components/CopyCommand";
import { ArrowIcon, GitHubIcon } from "../components/Icons";
import { LINKS, PAPER_URL } from "../lib/content";
import { NUM_SCENES } from "../stage/scenes";
import Stage, { Progress } from "../stage/Stage";
import { getWorld } from "../stage/world";

/** Inline code. */
function C({ children }: { children: ReactNode }) {
  return <code className="font-mono text-[0.92em] text-ink">{children}</code>;
}

interface Step {
  eyebrow: string;
  title: ReactNode;
  body: ReactNode;
  code?: string;
}

function useSteps(): Step[] {
  const n = getWorld().sliceCounts;
  return useMemo(
    () => [
      {
        eyebrow: "torch_brain.data",
        title: "A recording is one object, indexed by time.",
        body: (
          <>
            Each field keeps its own timing: spikes are irregular events, LFP
            and hand velocity are sampled at their own rates, trials are
            intervals. The units table rides along as an <C>ArrayDict</C>.
          </>
        ),
        code: `data = Data.load("recording.h5")
data.spikes   # IrregularTimeSeries
data.lfp      # RegularTimeSeries, 250 Hz
data.hand     # RegularTimeSeries, 100 Hz
data.trials   # Interval`,
      },
      {
        eyebrow: "Slicing",
        title: "One slice crops every signal.",
        body: (
          <>
            <C>slice</C> cuts every field to the same window, whatever its
            sampling rate. Timestamps in the slice start at zero, so every
            sample looks the same to your model.
          </>
        ),
        code: `window = data.slice(4.0, 6.0)
window.spikes  # ${n.spikes.toLocaleString("en-US")} spikes
window.lfp     # ${n.lfp} samples at 250 Hz
window.hand    # ${n.hand} samples at 100 Hz`,
      },
      {
        eyebrow: "Lazy loading",
        title: "Only what you touch is read from disk.",
        body: (
          <>
            Each recording is one HDF5 file. <C>Data.load</C> reads no signals
            and slicing only records the window. A field is read when you access
            it, and only inside the window.
          </>
        ),
        code: `data = Data.load("recording.h5")
window = data.slice(4.0, 6.0)  # nothing read yet
window.spikes.timestamps  # reads ${n.spikes} spike times
window.hand.vel           # reads ${n.hand} samples`,
      },
      {
        eyebrow: "Samplers",
        title: "Pick training windows on the fly.",
        body: (
          <>
            Recordings are stored whole. A dataset is indexed by{" "}
            <C>DatasetIndex(recording_id, start, end)</C>, and a sampler draws
            those from the train intervals while training runs. A new window
            length is an argument, not a new preprocessing run.
          </>
        ),
        code: `train = dataset.get_sampling_intervals("train")
sampler = RandomFixedWindowSampler(
    sampling_intervals=train,
    window_length=1.0,  # seconds
)`,
      },
      {
        eyebrow: "Multi-dataset",
        title: "One sampler draws from many datasets.",
        body: (
          <>
            <C>NestedDataset</C> wraps several datasets into one. Recording ids
            become{" "}
            <span className="whitespace-nowrap">
              <C>"&lt;dataset&gt;/&lt;recording_id&gt;"</C>
            </span>
            , and the same sampler and <C>DataLoader</C> pick windows across
            labs and modalities: spikes, calcium imaging, iEEG, EEG.
          </>
        ),
        code: `dataset = NestedDataset([
    PerichMillerPopulation2018(),
    AllenVisualCodingOphys2016(),
    Neuroprobe2025(),
])`,
      },
      {
        eyebrow: "Transforms",
        title: "Each window becomes model inputs.",
        body: (
          <>
            A transform turns the lazy slice into tensors. You choose the
            representation: raw spike times, binned counts, channels. Windows
            hold different numbers of spikes, so samples differ in length.
          </>
        ),
        code: `def transform(data):  # lazy slice -> model inputs
    spikes = data.spikes
    return {"spike_times": pad(spikes.timestamps),
            "spike_units": pad(spikes.unit_index)}`,
      },
      {
        eyebrow: "Batching",
        title: "From here on, it is plain PyTorch.",
        body: (
          <>
            <C>collate</C> is a drop-in <C>collate_fn</C>. Arrays wrapped in{" "}
            <C>pad</C> are padded to the longest sample; <C>chain</C>{" "}
            concatenates them instead. The batch goes straight into your model.
          </>
        ),
        code: `loader = DataLoader(
    dataset, sampler=sampler,
    batch_size=32, collate_fn=collate,
)
for batch in loader:
    output = model(**batch)`,
      },
    ],
    [n],
  );
}

/* -------------------------------------------------------------------------- */

function Hero() {
  return (
    <div className="w-full max-w-[34rem] min-w-0">
      <p className="font-mono text-[12.5px] text-ink2">
        Open-source PyTorch library · Apache-2.0
      </p>
      <h1 className="mt-4 text-[34px] leading-[1.08] font-medium tracking-[-0.025em] text-ink sm:text-[42px] min-[1400px]:text-[50px]">
        The data layer for deep learning on neural recordings.
      </h1>
      <p className="mt-5 max-w-[30rem] text-[16px] leading-[1.6] text-ink2 sm:text-[17px]">
        TorchBrain stores each recording as signals indexed by time, reads only
        the windows and fields a sample needs, and picks training windows on the
        fly. Everything after the data loader is standard PyTorch.
      </p>
      <div className="mt-7">
        <CopyCommand command="pip install torch torch_brain" />
      </div>
      <div className="mt-6 flex items-center gap-6 text-[15px]">
        <a
          href={LINKS.docs}
          className="flex items-center gap-1.5 font-medium text-flame hover:underline"
        >
          Read the docs <ArrowIcon />
        </a>
        <a
          href={LINKS.github}
          className="flex items-center gap-2 text-ink2 transition-colors hover:text-ink"
        >
          <GitHubIcon /> GitHub
        </a>
        {PAPER_URL && (
          <a
            href={PAPER_URL}
            className="text-ink2 transition-colors hover:text-ink"
          >
            Paper
          </a>
        )}
      </div>
      <p className="mt-14 hidden font-mono text-[12px] text-ink3 lg:block">
        Scroll to follow one recording from disk to a batch.
      </p>
    </div>
  );
}

function StepText({ step, index }: { step: Step; index: number }) {
  return (
    <div className="w-full max-w-[30rem] min-w-0">
      <p className="font-mono text-[12.5px] text-ink3">
        <span className="tnum text-ink2">{String(index).padStart(2, "0")}</span>
        <span className="mx-2">/</span>
        {step.eyebrow}
      </p>
      <h2 className="mt-3 text-[24px] leading-[1.15] font-medium tracking-[-0.02em] text-ink sm:text-[30px]">
        {step.title}
      </h2>
      <p className="mt-4 text-[15.5px] leading-[1.6] text-ink2">{step.body}</p>
      {step.code && <Code code={step.code} className="mt-6" />}
    </div>
  );
}

/* -------------------------------------------------------------------------- */

const STAGE_LABEL =
  "One synthetic recording, drawn as a spike raster, LFP traces, hand velocity and trial intervals on a shared time axis. As you scroll, it is sliced, read lazily, sampled into windows, joined by recordings from other datasets, and turned into a padded batch.";

/** The pinned stage with text steps scrolling past it. */
function Story() {
  const steps = useSteps();
  const progress = useMemo(() => new Progress(), []);
  const stepRefs = useRef<(HTMLElement | null)[]>([]);
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let anchors: number[] = [];
    let frame = 0;
    const desktop = window.matchMedia("(min-width: 1024px)");

    const measure = () => {
      const vh = window.innerHeight;
      const stage = stageRef.current?.getBoundingClientRect();
      const navH = desktop.matches ? 52 : 48;
      // Where a step's center sits when it is "current".
      const focus = desktop.matches
        ? navH + (vh - navH) / 2
        : (stage ? navH + stage.height : vh / 2) +
          (vh - navH - (stage?.height ?? 0)) * 0.42;
      anchors = stepRefs.current.map((el, i) => {
        if (!el || i === 0) return 0;
        const r = el.getBoundingClientRect();
        return Math.max(0, r.top + window.scrollY + r.height / 2 - focus);
      });
      for (let i = 1; i < anchors.length; i++)
        anchors[i] = Math.max(anchors[i], anchors[i - 1] + 1);
    };

    const update = () => {
      frame = 0;
      const y = window.scrollY;
      let p = NUM_SCENES - 1;
      for (let i = 0; i < anchors.length - 1; i++) {
        if (y < anchors[i + 1]) {
          p = i + Math.max(0, (y - anchors[i]) / (anchors[i + 1] - anchors[i]));
          break;
        }
      }
      progress.set(p);
      stepRefs.current.forEach((el, i) => {
        if (!el) return;
        const d = Math.abs(p - i);
        const o = 1 - 0.78 * Math.max(0, Math.min(1, (d - 0.22) * 1.9));
        el.style.opacity = String(o);
      });
    };

    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const onResize = () => {
      measure();
      onScroll();
    };

    measure();
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    const ro = new ResizeObserver(onResize);
    stepRefs.current.forEach((el) => el && ro.observe(el));
    document.fonts?.ready.then(onResize);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      ro.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [progress]);

  return (
    <div className="relative flex flex-col lg:flex-row-reverse">
      {/* Stage: pinned at the top on phones, on the right on desktop. */}
      <div
        ref={stageRef}
        className="sticky top-12 z-10 h-[46svh] w-full shrink-0 self-start border-b border-hair bg-bg lg:top-[52px] lg:h-[calc(100svh-52px)] lg:w-[64%] lg:border-b-0"
      >
        <Stage progress={progress} label={STAGE_LABEL} />
      </div>

      {/* Text steps. */}
      <div className="relative min-w-0 flex-1 px-5 sm:px-8 lg:pr-4 lg:pl-10 xl:pl-14">
        <section
          id="top"
          data-step
          ref={(el) => {
            stepRefs.current[0] = el;
          }}
          className="flex min-h-[calc(54svh-48px)] items-start pt-8 pb-16 lg:min-h-[calc(100svh-52px)] lg:items-center lg:py-12"
        >
          <Hero />
        </section>
        {steps.map((step, i) => (
          <section
            key={i}
            data-step
            ref={(el) => {
              stepRefs.current[i + 1] = el;
            }}
            className={`flex items-center py-12 ${
              i === steps.length - 1
                ? "min-h-[64svh] lg:min-h-[100svh]"
                : "min-h-[58svh] lg:min-h-[92svh]"
            }`}
          >
            <StepText step={step} index={i + 1} />
          </section>
        ))}
      </div>
    </div>
  );
}

export default Story;
