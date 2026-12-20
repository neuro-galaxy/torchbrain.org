import Listing from "../components/Listing";
import {
  C,
  CaptionLabel,
  Figure,
  Section,
  SectionHead,
} from "../components/Prose";
import NestedFigure from "../figures/NestedFigure";

const NESTED_PY = `from torch_brain.datasets import (
    AllenVisualCodingOphys2016,
    KempSleepEDF2013,
    NestedDataset,
    PerichMillerPopulation2018,
    VollanMoserAlternating2025,
)
from torch_brain.samplers import RandomFixedWindowSampler

dataset = NestedDataset(
    {
        "perich": PerichMillerPopulation2018(root),
        "vollan": VollanMoserAlternating2025(root),
        "allen": AllenVisualCodingOphys2016(root),
        "kemp": KempSleepEDF2013(root),
    },
    transform=transform,
)
sampler = RandomFixedWindowSampler(
    sampling_intervals=dataset.get_sampling_intervals("train"),
    window_length=1.0,
)`;

function Nested() {
  return (
    <Section id="multi-dataset">
      <SectionHead
        layout="split"
        label="Many datasets, one loader"
        title="Train one model on recordings from many labs and modalities."
      >
        <p>
          <C>NestedDataset</C> wraps several datasets, given as a list or a
          dict, into one <C>Dataset</C>. Recording ids become{" "}
          <C>"&lt;dataset_name&gt;/&lt;recording_id&gt;"</C>, so the same
          sampler and <C>DataLoader</C> draw windows from all of them at once.
        </p>
      </SectionHead>

      <Figure
        n={5}
        className="mt-12 sm:mt-14"
        caption={
          <>
            One sampler over a <C>NestedDataset</C> of four public datasets:
            five recordings of each are drawn, with their real ids and the
            dataset sizes given in the library's docs. The sampler draws
            equal-length windows across all of them, and each one joins the same
            batch under its nested id. The ids and dataset sizes are real; the
            signals drawn inside the recordings are synthetic, and recording
            lengths and window widths are not to scale.
          </>
        }
      >
        <NestedFigure />
      </Figure>

      <div className="mt-14 grid gap-8 sm:mt-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,560px)] lg:gap-14">
        <div className="order-2 max-w-[420px] space-y-4 text-[15.5px] leading-[1.65] text-[#2b2f36] lg:order-1 lg:pt-12">
          <p>
            The transform receives each slice with its own fields, so it can
            turn spikes, fluorescence traces and EEG channels into whatever
            tokens or tensors the model expects.
          </p>
          <p>
            <C>NestedDataset</C> objects can themselves be nested, and the
            prefixes compose the same way.
          </p>
        </div>
        <Listing
          className="order-1 lg:order-2"
          code={NESTED_PY}
          file="nested.py"
          caption={
            <>
              <CaptionLabel>Listing 3.</CaptionLabel> Spiking, calcium imaging
              and EEG recordings behind one <C>Dataset</C> and one sampler.
            </>
          }
        />
      </div>
    </Section>
  );
}

export default Nested;
