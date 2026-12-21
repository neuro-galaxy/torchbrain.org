// Right under the picture: the code it stands for, and why it exists.

import type { ReactNode } from "react";
import Listing from "../components/Listing";
import { TYPES, type TypeKey } from "../lib/colors";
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

/** A phrase marked in its data type's lane color, as in the figures. */
function Mark({ type, children }: { type: TypeKey; children: ReactNode }) {
  return (
    <span
      className="box-decoration-clone rounded-[3px] px-[3px] py-[1px]"
      style={{
        background: TYPES[type].fill,
        boxShadow: `inset 0 -1.5px 0 ${TYPES[type].ink}`,
      }}
    >
      {children}
    </span>
  );
}

/** The bridge into the zoom-ins: why, and the color code they use. */
export function Why() {
  return (
    <section id="why" className="scroll-mt-16 py-10 sm:py-12">
      <Container>
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-x-14 gap-y-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,540px)]">
          <header>
            <Eyebrow>Why TorchBrain</Eyebrow>
            <h2 className="mt-2 max-w-[560px] text-[30px] leading-[1.08] font-semibold tracking-[-0.03em] sm:text-[38px]">
              Neural data is messy. <br className="hidden lg:inline" />
              Training on it shouldn't be.
            </h2>
          </header>
          <p className="text-[17px] leading-[1.7] text-[#2b2f36] sm:text-[18px] lg:pt-[30px]">
            One recording mixes very different things:{" "}
            <Mark type="irregular">spikes</Mark> (the moments individual neurons
            fire),{" "}
            <Mark type="regular">
              signals sampled hundreds or thousands of times a second
            </Mark>
            , <Mark type="regular">what the animal or person was doing</Mark>,
            and <Mark type="interval">labels for each trial</Mark>. Recordings
            run for minutes or hours, and the neurons or channels recorded
            change from one session to the next. TorchBrain turns all of it into
            training samples for PyTorch.
          </p>
        </div>
      </Container>
    </section>
  );
}
