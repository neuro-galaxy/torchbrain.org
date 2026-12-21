import {
  Eyebrow,
  Figure,
  Headline,
  Lead,
  More,
  Section,
} from "../components/Prose";
import SamplersFigure from "../figures/SamplersFigure";
import { LINKS } from "../lib/content";

function Samplers() {
  return (
    <Section id="samplers">
      <header>
        <Eyebrow>Samplers</Eyebrow>
        <Headline>Pick training windows on the fly.</Headline>
      </header>

      <Figure className="mt-9 sm:mt-10">
        <SamplersFigure />
      </Figure>

      <div className="mt-8 grid gap-x-14 gap-y-4 sm:mt-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-end">
        <Lead className="max-w-[680px]">
          <p>
            Recordings are stored whole. While training runs, a sampler decides
            which windows to use: random windows for training, windows in order
            for evaluation, or one per trial. Trying a new window length is one
            argument, not a new preprocessing run.
          </p>
        </Lead>
        <div className="lg:pb-1.5">
          <More href={LINKS.samplingGuide}>Read the sampling guide</More>
          <p className="mt-2 text-[13.5px] text-mute">
            One synthetic 60-second recording; the session id is real.
          </p>
        </div>
      </div>
    </Section>
  );
}

export default Samplers;
