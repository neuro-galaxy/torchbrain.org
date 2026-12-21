import Listing from "../components/Listing";
import {
  C,
  Eyebrow,
  Figure,
  Headline,
  Lead,
  Section,
} from "../components/Prose";
import BatchFigure from "../figures/BatchFigure";
import PipelineFigure from "../figures/PipelineFigure";

// The paper's listing (snippets/loader.py).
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

function Pipeline() {
  return (
    <Section id="pytorch">
      <header className="grid gap-x-14 gap-y-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div>
          <Eyebrow>Training</Eyebrow>
          <Headline>From there, it is plain PyTorch.</Headline>
        </div>
        <Lead className="max-w-[600px] lg:pt-[36px]">
          <p>
            Samples come in different lengths. <C>collate</C> pads or chains
            them into a batch, and the batch goes into any <C>nn.Module</C>. The{" "}
            <C>DataLoader</C>, the model and the training loop are the ones you
            already know.
          </p>
        </Lead>
      </header>

      <Figure className="pipeline-fig mt-9 sm:mt-10">
        <PipelineFigure />
      </Figure>

      <div className="mt-12 grid gap-10 sm:mt-14 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-12">
        <Listing
          code={LOADER_PY}
          file="train.py"
          caption="Each batch is random one-second windows from 111 motor cortex recordings."
        />
        <Figure caption="Synthetic spike counts." className="batch-fig">
          <BatchFigure />
        </Figure>
      </div>
    </Section>
  );
}

export default Pipeline;
