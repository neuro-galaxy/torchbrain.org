import Code from "../components/Code";
import CopyCommand from "../components/CopyCommand";
import { ArrowIcon, GitHubIcon } from "../components/Icons";
import { LINKS, PAPER_URL } from "../lib/content";

// The paper's listing.
const EXAMPLE = `from torch.utils.data import DataLoader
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

function GetStarted() {
  return (
    <section id="start" className="border-t border-hair">
      <div className="grid max-w-[1440px] gap-12 px-5 py-20 sm:px-8 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-16 lg:px-10 lg:py-28">
        <div>
          <p className="font-mono text-[12.5px] text-ink3">Get started</p>
          <h2 className="mt-3 max-w-[22rem] text-[28px] leading-[1.12] font-medium tracking-[-0.02em] sm:text-[36px]">
            Install it and train on a public dataset.
          </h2>
          <ol className="mt-8 space-y-6 text-[15px] text-ink2">
            <li>
              <p>
                <span className="tnum mr-2 font-mono text-[12.5px] text-ink3">
                  1
                </span>
                Install TorchBrain (Python 3.10 or later).
              </p>
              <CopyCommand
                className="mt-3"
                command="pip install torch torch_brain"
              />
            </li>
            <li>
              <p>
                <span className="tnum mr-2 font-mono text-[12.5px] text-ink3">
                  2
                </span>
                Download and convert a dataset.
              </p>
              <CopyCommand
                className="mt-3 max-w-full overflow-x-auto"
                command="brainsets prepare perich_miller_population_2018"
              />
            </li>
            <li>
              <p>
                <span className="tnum mr-2 font-mono text-[12.5px] text-ink3">
                  3
                </span>
                Train on random one-second windows from all 111 sessions.
              </p>
            </li>
          </ol>
          <div className="mt-10 flex flex-wrap items-center gap-x-7 gap-y-3 text-[15px]">
            <a
              href={LINKS.docs}
              className="inline-flex items-center gap-1.5 font-medium text-flame hover:underline"
            >
              Read the docs <ArrowIcon />
            </a>
            <a
              href={LINKS.github}
              className="inline-flex items-center gap-2 text-ink2 hover:text-ink"
            >
              <GitHubIcon /> GitHub
            </a>
            <a href={LINKS.discord} className="text-ink2 hover:text-ink">
              Discord
            </a>
            {PAPER_URL && (
              <a href={PAPER_URL} className="text-ink2 hover:text-ink">
                Paper
              </a>
            )}
          </div>
        </div>
        <figure className="min-w-0">
          <Code code={EXAMPLE} size="md" />
          <figcaption className="mt-4 pl-4 text-[13.5px] text-ink3">
            Each batch is composed of random one-second windows from 111 motor
            cortex recordings.
          </figcaption>
        </figure>
      </div>
    </section>
  );
}

export default GetStarted;
