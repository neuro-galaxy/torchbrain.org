import type { ReactNode } from "react";
import { Container, Eyebrow } from "../components/Prose";
import { TYPES, type TypeKey } from "../lib/colors";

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

function Why() {
  return (
    <section id="why" className="scroll-mt-14 py-14 sm:py-[68px]">
      <Container>
        <Eyebrow>Why TorchBrain</Eyebrow>
        <h2 className="mt-3 max-w-[980px] text-[32px] leading-[1.08] font-semibold tracking-[-0.03em] sm:text-[52px] sm:leading-[1.04]">
          Neural data is messy.{" "}
          <span className="sm:block">Training on it shouldn't be.</span>
        </h2>
        <div className="mt-8 grid sm:mt-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-14">
          <div aria-hidden className="hidden lg:block" />
          <p className="max-w-[640px] text-[18px] leading-[1.7] text-[#2b2f36] sm:text-[20px] sm:leading-[1.65]">
            One recording mixes very different things:{" "}
            <Mark type="irregular">spikes</Mark> (the moments individual neurons
            fire),{" "}
            <Mark type="regular">
              signals sampled hundreds or thousands of times a second
            </Mark>
            , <Mark type="regular">what the animal or person was doing</Mark>,
            and <Mark type="interval">labels for each trial</Mark>. Recordings
            run for minutes or hours, and the neurons or channels recorded
            change from one session to the next.{" "}
            <span className="font-medium text-ink">
              TorchBrain turns all of it into training samples for PyTorch.
            </span>
          </p>
        </div>
      </Container>
    </section>
  );
}

export default Why;
