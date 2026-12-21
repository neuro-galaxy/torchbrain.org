import { Eyebrow, Lead, More, Slide, Title } from "../components/Section";
import SamplersFigure from "../figures/SamplersFigure";
import { LINKS } from "../lib/content";

function SamplerDemo() {
  return (
    <Slide id="samplers" align="top">
      <div className="grid grid-cols-1 gap-x-12 gap-y-4 md:grid-cols-12 md:items-end">
        <div className="md:col-span-5">
          <Eyebrow>Samplers</Eyebrow>
          <Title>Pick training windows on the fly.</Title>
        </div>
        <div className="md:col-span-7">
          <Lead>
            Recordings are stored whole. While training runs, a sampler decides
            which windows to use: random windows for training, windows in order
            for evaluation, or one per trial. Trying a new window length is one
            argument, not a new preprocessing run.
          </Lead>
          <More href={LINKS.samplingGuide} className="mt-3">
            Read the sampling guide
          </More>
        </div>
      </div>

      <div className="mt-6 rounded-[12px] border-2 border-ink bg-box px-4 pt-4 pb-3 tall:mt-10 tall:px-5 tall:pt-5">
        <SamplersFigure />
      </div>
      <p className="mt-2.5 text-[13px] text-mute">
        Three samplers on one synthetic 60-second recording; the session id is
        real.
      </p>
    </Slide>
  );
}

export default SamplerDemo;
