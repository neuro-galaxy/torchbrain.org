import Listing from "../components/Listing";
import {
  C,
  CaptionLabel,
  Figure,
  Section,
  SectionHead,
} from "../components/Prose";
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
    output = model(**batch)
    ...`;

function Pipeline() {
  return (
    <Section id="loading">
      <SectionHead
        layout="wide"
        label="From recordings to batches"
        title="Everything after the data loader is standard PyTorch."
      >
        <p>
          The <C>Dataset</C> lazily loads and transforms each window, and{" "}
          <C>collate</C> pads or chains the variable-length results, all inside
          a plain <C>torch.utils.data.DataLoader</C>.
        </p>
      </SectionHead>

      <Figure
        n={4}
        className="mt-12 sm:mt-14"
        caption={
          <>
            Data loading in TorchBrain. A sampler emits <C>DatasetIndex</C>{" "}
            objects, the <C>Dataset</C> lazily loads and transforms each time
            slice, and <C>collate</C> batches the results. The result plugs
            directly into a standard PyTorch <C>DataLoader</C>.
          </>
        }
      >
        <PipelineFigure />
      </Figure>

      <div className="mt-14 grid gap-8 sm:mt-16 lg:grid-cols-[minmax(0,700px)_minmax(0,1fr)] lg:gap-14">
        <Listing
          code={LOADER_PY}
          file="loader.py"
          caption={
            <>
              <CaptionLabel>Listing 2.</CaptionLabel> Example data loading
              pipeline. Each batch is composed of random one-second windows from
              111 motor cortex recordings.
            </>
          }
        />
        <div className="max-w-[420px] space-y-4 text-[15.5px] leading-[1.65] text-[#2b2f36] lg:pt-12">
          <p>
            <C>transform</C> is yours: it turns the lazy slice into model
            inputs. For two-second windows, change <C>window_length</C>; the
            data on disk stays as it is.
          </p>
        </div>
      </div>
    </Section>
  );
}

export default Pipeline;
