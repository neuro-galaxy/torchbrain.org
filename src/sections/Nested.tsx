import Listing from "../components/Listing";
import { C, Eyebrow, Headline, Lead, Section } from "../components/Prose";
import WallFigure from "../figures/WallFigure";

// Checked against torch_brain's main: a list of datasets is named by class
// name; KochiVisualNamingDS006914 needs a split type.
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

function Nested() {
  return (
    <Section id="multi-dataset">
      <header className="grid gap-x-14 gap-y-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div>
          <Eyebrow>Multi-dataset training</Eyebrow>
          <Headline>Train on many datasets with one DataLoader.</Headline>
        </div>
        <Lead className="max-w-[480px] lg:pt-[36px]">
          <p>
            <C>NestedDataset</C> puts several datasets behind one. The same
            sampler then draws windows from every recording, so one batch can
            mix sessions, subjects, labs and recording types.
          </p>
        </Lead>
      </header>

      <div id="wall" className="mt-9 sm:mt-10">
        <WallFigure />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-14">
        <Listing code={NESTED_PY} file="train.py" />
        <p className="max-w-[460px] text-[13.5px] leading-[1.55] text-mute lg:pt-4">
          Recording ids become{" "}
          <C>"&lt;dataset_name&gt;/&lt;recording_id&gt;"</C>. The signals drawn
          are synthetic; the dataset names, sizes and Perich session ids are
          real.
        </p>
      </div>
    </Section>
  );
}

export default Nested;
