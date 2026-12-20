import { C, Section, SectionHead } from "../components/Prose";

function Why() {
  return (
    <Section id="why">
      <SectionHead
        layout="split"
        label="Why a data layer"
        title="Neural recordings need their own data layer."
      >
        <p>
          One recording mixes spike times, signals sampled at different rates,
          behavior and trials; the recorded neurons change from session to
          session, and models train on short windows of long recordings. Loading
          has to be <em>efficient</em> (read only the window and signals a
          sample needs), <em>flexible</em> (a new window length or input means
          no reprocessing) and <em>PyTorch-native</em> (plain <C>DataLoader</C>
          ).
        </p>
      </SectionHead>
    </Section>
  );
}

export default Why;
