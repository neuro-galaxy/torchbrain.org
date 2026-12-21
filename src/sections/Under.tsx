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
    <section id="multi-dataset" className="scroll-mt-16 pt-4 pb-4 sm:pb-6">
      <Container>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-x-14 gap-y-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,720px)] lg:items-center">
          <p className="max-w-[420px] text-[18px] leading-[1.55] text-[#2b2f36] sm:text-[19px]">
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
    <section id="why" className="scroll-mt-16 py-6 sm:py-8">
      <Container>
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-x-14 gap-y-4 rounded-[14px] border-2 border-ink bg-[#f8f8f8] px-6 py-6 sm:px-9 sm:py-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,560px)]">
          <header>
            <Eyebrow>Why TorchBrain</Eyebrow>
            <h2 className="mt-2 max-w-[480px] text-[28px] leading-[1.12] font-semibold tracking-[-0.028em] sm:text-[33px]">
              Neural data is messy. Training on it shouldn't be.
            </h2>
          </header>
          <p className="text-[16.5px] leading-[1.6] text-[#2b2f36] lg:pt-[29px]">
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
