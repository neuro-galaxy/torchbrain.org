import Code from "../components/Code";
import { C, Eyebrow, Lead, Slide, Title } from "../components/Section";
import BatchFigure from "../figures/BatchFigure";
import { TALL, useMediaQuery } from "../lib/hooks";

// The paper's listing (snippets/loader.py).
const TRAIN_PY = `from torch.utils.data import DataLoader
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

function PlainPyTorch() {
  const tall = useMediaQuery(TALL);
  return (
    <Slide id="pytorch" align="top">
      <div className="grid grid-cols-1 gap-x-12 gap-y-4 md:grid-cols-12 md:items-end">
        <div className="md:col-span-5">
          <Eyebrow>Training</Eyebrow>
          <Title>From there, it is plain PyTorch.</Title>
        </div>
        <div className="md:col-span-7">
          <Lead>
            Samples come in different lengths. <C>collate</C> pads or chains
            them into a batch, and the batch goes into any <C>nn.Module</C>. The{" "}
            <C>DataLoader</C>, the model and the training loop are the ones you
            already know.
          </Lead>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 items-start gap-x-12 gap-y-10 tall:mt-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div>
          <Code code={TRAIN_PY} title="train.py" />
          <p className="mt-2.5 text-[13px] text-mute">
            Each batch is random one-second windows from 111 motor cortex
            recordings.
          </p>
        </div>
        <div>
          <BatchFigure compact={!tall} />
          <div aria-hidden className="flex flex-col items-center">
            <svg width="12" height="30" viewBox="0 0 12 30" className="block">
              <path d="M6 1V22" stroke="#111318" strokeWidth="1.5" />
              <path d="M1 21h10l-5 8z" fill="#111318" />
            </svg>
            <div className="rounded-[8px] border-[1.5px] border-[#9aa0a8] bg-[#efefef] px-6 py-2 font-mono text-[14px] font-semibold text-[#5f656d]">
              model(**batch)
            </div>
          </div>
          <p className="mt-2.5 text-[13px] text-mute">
            Synthetic spike counts.
          </p>
        </div>
      </div>
    </Slide>
  );
}

export default PlainPyTorch;
