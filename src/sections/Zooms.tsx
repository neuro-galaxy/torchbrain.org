// Four short blocks under the picture. Each opens up one part of it, and
// starts with a locator: a miniature of the picture with that part outlined.

import type { ReactNode } from "react";
import Listing from "../components/Listing";
import { A, C, Container } from "../components/Prose";
import BatchFigure from "../figures/BatchFigure";
import DataFormatFigure from "../figures/DataFormatFigure";
import LazyFigure from "../figures/LazyFigure";
import Locator, { type Part } from "../figures/picture/Locator";
import SamplersFigure from "../figures/SamplersFigure";
import { LINKS } from "../lib/content";

/** A locator in a small frame, with a plain label under it. */
function Inset({ part, where }: { part: Part; where: string }) {
  return (
    <figure className="w-[300px] max-w-full">
      <div className="rounded-[10px] border-[1.5px] border-ink bg-white p-1.5">
        <Locator part={part} width={286} />
      </div>
      <figcaption className="mt-2 font-mono text-[12px] text-mute">
        {where}
      </figcaption>
    </figure>
  );
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="text-[15px] font-medium text-mute">{children}</p>;
}

export function Headline({ children }: { children: ReactNode }) {
  return (
    <h2 className="mt-2 text-[30px] leading-[1.1] font-semibold tracking-[-0.028em] text-balance sm:text-[40px]">
      {children}
    </h2>
  );
}

function Zoom({
  id,
  part,
  where,
  eyebrow,
  title,
  children,
  aside,
  figure,
  flip = false,
}: {
  id: string;
  part: Part;
  where: string;
  eyebrow: string;
  title: string;
  children: ReactNode;
  aside?: ReactNode;
  figure: ReactNode;
  flip?: boolean;
}) {
  return (
    <section id={id} className="scroll-mt-16 py-12 sm:py-16">
      <Container>
        <div
          className={`grid grid-cols-[minmax(0,1fr)] items-start gap-x-12 gap-y-7 ${
            flip
              ? "lg:grid-cols-[minmax(0,680px)_1fr_300px]"
              : "lg:grid-cols-[300px_minmax(0,680px)]"
          }`}
        >
          <div className={flip ? "lg:order-last lg:col-start-3" : ""}>
            <Inset part={part} where={where} />
          </div>
          <header className={flip ? "lg:col-start-1 lg:row-start-1" : ""}>
            <Eyebrow>{eyebrow}</Eyebrow>
            <Headline>{title}</Headline>
            <div className="mt-4 max-w-[620px] space-y-3 text-[17px] leading-[1.6] text-[#2b2f36]">
              {children}
            </div>
            {aside && <div className="mt-6 max-w-[520px]">{aside}</div>}
          </header>
        </div>
        <div className="mt-10 sm:mt-12">{figure}</div>
      </Container>
    </section>
  );
}

const SLICE_PY = `window = data.slice(4.0, 6.0)
window.spikes.timestamps  # from 0 to 2 s
window.lfp.voltage        # 2,000 samples
window.trials             # overlapping trials`;

// The canonical example (the paper's listing).
const LOADER_PY = `from torch.utils.data import DataLoader
from torch_brain.batching import collate, pad
from torch_brain.datasets import PerichMillerPopulation2018
from torch_brain.samplers import RandomFixedWindowSampler

def transform(data):  # lazy time slice -> model inputs
    return {"spike_times": pad(data.spikes.timestamps),
            "spike_units": pad(data.spikes.unit_index)}

dataset = PerichMillerPopulation2018("data/processed", transform=transform)
sampler = RandomFixedWindowSampler(
    sampling_intervals=dataset.get_sampling_intervals("train"),
    window_length=1.0,  # seconds
)
loader = DataLoader(dataset, sampler=sampler, batch_size=32, collate_fn=collate)

# From here on, it's just PyTorch
for batch in loader:
    output = model(**batch)`;

function Zooms() {
  return (
    <>
      <Zoom
        id="data-format"
        part="recording"
        where="one recording"
        eyebrow="Data format"
        title="Crop every signal to the same time window."
        aside={
          <div>
            <Listing code={SLICE_PY} />
          </div>
        }
        figure={<DataFormatFigure compact />}
      >
        <p>
          A recording is one <C>Data</C> object. Spike times stay spike times,
          sampled signals keep their own sampling rate, and trials are
          intervals. Ask for a time window and every signal is cropped to it
          together.
        </p>
        <p className="text-[15.5px]">
          <A href={LINKS.dataGuide}>Read the data format guide</A>
        </p>
      </Zoom>

      <Zoom
        id="lazy-loading"
        part="window"
        where="one window"
        eyebrow="Lazy loading"
        title="Only what you touch is read from disk."
        flip
        figure={<LazyFigure />}
      >
        <p>
          Opening a recording loads no signals. Data is read from the file when
          your code asks for a field, and only for the window you asked for. You
          can train on datasets far bigger than your memory.
        </p>
        <p className="text-[15.5px]">
          <A href={LINKS.ioGuide}>Read about saving and loading data</A>
        </p>
      </Zoom>

      <Zoom
        id="samplers"
        part="sampler"
        where="the sampler"
        eyebrow="Samplers"
        title="Pick training windows on the fly."
        figure={<SamplersFigure />}
      >
        <p>
          Recordings are stored whole. While training runs, a sampler decides
          which windows to use: random windows for training, windows in order
          for evaluation, or one per trial. Trying a new window length is one
          argument, not a new preprocessing run.
        </p>
        <p className="text-[15.5px]">
          <A href={LINKS.samplingGuide}>Read the sampling guide</A>
        </p>
      </Zoom>

      <Zoom
        id="training"
        part="batch"
        where="the batch and the model"
        eyebrow="Training"
        title="From there, it is plain PyTorch."
        flip
        figure={
          <div className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,640px)] lg:gap-12">
            <BatchFigure />
            <div className="min-w-0">
              <Listing code={LOADER_PY} file="train.py" />
              <p className="mt-3 text-[14px] leading-[1.55] text-mute">
                Each batch is random one-second windows from 111 motor cortex
                recordings.
              </p>
            </div>
          </div>
        }
      >
        <p>
          Samples come in different lengths. <C>collate</C> pads or chains them
          into a batch, and the batch goes into any <C>nn.Module</C>. The{" "}
          <C>DataLoader</C>, the model and the training loop are the ones you
          already know.
        </p>
      </Zoom>
    </>
  );
}

export default Zooms;
