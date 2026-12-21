// Right under the picture: the code it stands for, and why it exists.

import Listing from "../components/Listing";
import { C, Container } from "../components/Prose";
import { Eyebrow } from "./Zooms";

// Verified against torch_brain's main branch (see the site's brief).
const NESTED_PY = `dataset = NestedDataset([
    PerichMillerPopulation2018(root),
    ChurchlandShenoyNeural2012(root),
    OdohertySabesNonhuman2017(root),
    AllenVisualCodingOphys2016(root),
    KochiVisualNamingDS006914(root, split_type="intrasession"),
], transform=transform)
sampler = RandomFixedWindowSampler(
    sampling_intervals=dataset.get_sampling_intervals("train"),
    window_length=1.0,
)
loader = DataLoader(dataset, sampler=sampler, batch_size=32, collate_fn=collate)`;

/** The code the picture stands for. */
export function MultiDataset() {
  return (
    <section id="multi-dataset" className="scroll-mt-16 pt-6 pb-16 sm:pb-20">
      <Container>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-x-14 gap-y-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,720px)] lg:items-center">
          <p className="max-w-[440px] text-[19px] leading-[1.55] text-[#2b2f36] sm:text-[21px]">
            <C>NestedDataset</C> puts several datasets behind one. The same
            sampler then draws windows from every recording, so one batch can
            mix sessions, subjects, labs and recording types.
          </p>
          <Listing code={NESTED_PY} />
        </div>
      </Container>
    </section>
  );
}

export function Why() {
  return (
    <section id="why" className="scroll-mt-16 py-14 sm:py-20">
      <Container>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-x-14 gap-y-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,640px)] lg:items-end">
          <header>
            <Eyebrow>Why TorchBrain</Eyebrow>
            <h2 className="mt-2 max-w-[520px] text-[34px] leading-[1.05] font-semibold tracking-[-0.03em] text-balance sm:text-[52px]">
              Neural data is messy. Training on it shouldn't be.
            </h2>
          </header>
          <p className="text-[17px] leading-[1.6] text-[#2b2f36] sm:text-[18px] lg:pb-1.5">
            One recording mixes very different things: spikes (the moments
            individual neurons fire), signals sampled hundreds or thousands of
            times a second, what the animal or person was doing, and labels for
            each trial. Recordings run for minutes or hours, and the neurons or
            channels recorded change from one session to the next. TorchBrain
            turns all of it into training samples for PyTorch.
          </p>
        </div>
      </Container>
    </section>
  );
}
