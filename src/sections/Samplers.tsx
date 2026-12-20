import { A, C, Figure, Section, SectionHead } from "../components/Prose";
import SamplersFigure from "../figures/SamplersFigure";
import { LINKS } from "../lib/content";

function Samplers() {
  return (
    <Section id="samplers">
      <SectionHead
        layout="split"
        label="Windows are chosen at training time"
        title="Pick training windows on the fly."
      >
        <p>
          A TorchBrain <C>Dataset</C> is indexed by{" "}
          <C>DatasetIndex(recording_id, start, end)</C>, not by an integer.
          Samplers take the intervals a dataset allows for a split and emit
          these indices while training runs. A new window length or sampling
          strategy is a one-argument change, not a new preprocessing run.
        </p>
        <p className="text-[15px]">
          <A href={LINKS.samplingGuide}>Read the sampling guide</A>
        </p>
      </SectionHead>

      <Figure
        n={3}
        className="mt-12 sm:mt-14"
        caption={
          <>
            Three samplers on the same synthetic 60-second recording, each
            emitting one <C>DatasetIndex</C> at a time through an epoch.{" "}
            <C>RandomFixedWindowSampler</C> tiles the train intervals with
            1-second windows from a random offset and shuffles them, so every
            epoch sees different windows. <C>SequentialFixedWindowSampler</C>{" "}
            tiles the test interval in order. <C>TrialSampler</C> returns one
            window per trial. The recording id is a real Perich session; the
            spikes, trials and splits drawn here are synthetic.
          </>
        }
      >
        <SamplersFigure />
      </Figure>
    </Section>
  );
}

export default Samplers;
