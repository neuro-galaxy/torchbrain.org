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

/** Figure first; the headline and words beneath it. */
function Samplers() {
  return (
    <Section id="samplers">
      <Figure caption="One synthetic 60-second recording; the session id is real.">
        <SamplersFigure />
      </Figure>

      <div className="mt-10 grid gap-x-14 gap-y-5 sm:mt-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div>
          <Eyebrow>Samplers</Eyebrow>
          <Headline>Pick training windows on the fly.</Headline>
        </div>
        <div className="lg:pt-[36px]">
          <Lead className="max-w-[620px]">
            <p>
              Recordings are stored whole. While training runs, a sampler
              decides which windows to use: random windows for training, windows
              in order for evaluation, or one per trial. Trying a new window
              length is one argument, not a new preprocessing run.
            </p>
          </Lead>
          <More href={LINKS.samplingGuide} className="mt-4">
            Read the sampling guide
          </More>
        </div>
      </div>
    </Section>
  );
}

export default Samplers;
