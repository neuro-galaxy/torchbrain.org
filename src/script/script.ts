// The page's spine: one real training script, `train.py`, and the stations
// that walk through it. Every name and signature here was checked against
// torch_brain's `main` branch (torch_brain/datasets, samplers, batching).

export const SHELL = [
  "$ pip install torch torch_brain",
  "$ brainsets prepare perich_miller_population_2018",
  "$ brainsets prepare churchland_shenoy_neural_2012",
  "$ brainsets prepare odoherty_sabes_nonhuman_2017",
];

export const PYTHON = `from torch.utils.data import DataLoader
from torch_brain.batching import collate, pad
from torch_brain.datasets import (
    ChurchlandShenoyNeural2012,
    NestedDataset,
    OdohertySabesNonhuman2017,
    PerichMillerPopulation2018,
)
from torch_brain.samplers import RandomFixedWindowSampler

root = "data/processed"
datasets = {
    "perich": PerichMillerPopulation2018(root),
    "churchland": ChurchlandShenoyNeural2012(root),
    "odoherty": OdohertySabesNonhuman2017(root),
}

def transform(data):  # lazy time slice -> model inputs
    return {
        "spike_times": pad(data.spikes.timestamps),
        "spike_units": pad(data.spikes.unit_index),
    }

dataset = NestedDataset(datasets, transform=transform)
intervals = dataset.get_sampling_intervals("train")
sampler = RandomFixedWindowSampler(
    sampling_intervals=intervals,
    window_length=1.0,  # seconds
)
loader = DataLoader(dataset, sampler=sampler,
                    batch_size=32, collate_fn=collate)

# From here on, it's just PyTorch
for batch in loader:
    output = model(**batch)`;

export const PY_LINES = PYTHON.split("\n");

/**
 * A line of the page's script: shell lines are "s1", "s2", Python lines are
 * their 1-based line number in `train.py`.
 */
export type LineRef = number | `s${number}`;

/** Inclusive line ranges, e.g. [[12, 16], [22, 22]]. */
export type Ranges = [number, number][];

export interface StationLines {
  shell?: boolean; // highlight the shell preamble
  py: Ranges; // highlighted train.py lines
}

export function rangesLabel(lines: StationLines): string {
  if (lines.shell) return `shell, ${SHELL.length} lines`;
  const parts = lines.py.map(([a, b]) => (a === b ? `${a}` : `${a}-${b}`));
  const n = lines.py.reduce((k, [a, b]) => k + b - a + 1, 0);
  return `train.py, line${n > 1 ? "s" : ""} ${parts.join(", ")}`;
}

export function isLit(lines: StationLines, ref: LineRef): boolean {
  if (typeof ref === "string") return !!lines.shell;
  return lines.py.some(([a, b]) => ref >= a && ref <= b);
}

// Names that come from torch_brain; the highlighter makes them stand out.
export const TB_NAMES = new Set([
  "torch_brain",
  "collate",
  "pad",
  "NestedDataset",
  "ChurchlandShenoyNeural2012",
  "OdohertySabesNonhuman2017",
  "PerichMillerPopulation2018",
  "RandomFixedWindowSampler",
  "get_sampling_intervals",
  "brainsets",
]);
