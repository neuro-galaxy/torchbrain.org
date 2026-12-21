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
      <header className="grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-end">
        <div>
          <Eyebrow>Multi-dataset training</Eyebrow>
          <Headline size="lg">
            Train on many datasets with one DataLoader.
          </Headline>
          <Lead className="mt-5 max-w-[480px]">
            <p>
              <C>NestedDataset</C> puts several datasets behind one. The same
              sampler then draws windows from every recording, so one batch can
              mix sessions, subjects, labs and recording types.
            </p>
          </Lead>
        </div>
        <Listing code={NESTED_PY} file="train.py" />
      </header>

      <div id="wall" className="mt-10 sm:mt-12">
        <WallFigure />
      </div>
      <p className="mt-2 text-[13.5px] leading-[1.55] text-mute">
        Recording ids become <C>"&lt;dataset_name&gt;/&lt;recording_id&gt;"</C>.
        The dataset ids and sizes are real; the signals drawn are synthetic.
      </p>
    </Section>
  );
}

export default Nested;
