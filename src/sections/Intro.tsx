import { useMemo } from "react";
import { Eyebrow, Lead, Slide } from "../components/Section";
import { WholeRecording } from "../figures/RecordingFigure";
import { computeLayout, makeSliceRecording } from "../figures/recording";
import { TALL, useElementWidth, useInView, useMediaQuery } from "../lib/hooks";

/** The recording the next slide slices, shown whole and still. */
function RecordingAtRest() {
  const [nearRef, near] = useInView<HTMLDivElement>({
    once: true,
    rootMargin: "600px",
  });
  const [sizeRef, width] = useElementWidth<HTMLDivElement>();
  const tall = useMediaQuery(TALL);
  const rec = useMemo(() => (near ? makeSliceRecording() : null), [near]);
  const size = width > 0 && width < 520 ? 0 : tall ? 2 : 1;
  const L = useMemo(
    () => (width > 0 ? computeLayout(width, size, "whole") : null),
    [width, size],
  );
  return (
    <div ref={nearRef}>
      <div
        ref={sizeRef}
        style={{
          minHeight: L?.height ?? computeLayout(1200, 1, "whole").height,
        }}
      >
        {L && rec && <WholeRecording L={L} rec={rec} />}
      </div>
    </div>
  );
}

function Intro() {
  return (
    <Slide id="why">
      <div className="grid grid-cols-1 gap-x-12 gap-y-5 md:grid-cols-12 md:items-end">
        <div className="md:col-span-7">
          <Eyebrow>Why TorchBrain</Eyebrow>
          <h2 className="mt-2.5 text-[32px] leading-[1.08] font-semibold tracking-[-0.03em] text-balance text-ink md:text-[42px] tall:text-[52px]">
            Neural data is messy.
            <br className="hidden md:inline" /> Training on it shouldn't be.
          </h2>
        </div>
        <Lead className="md:col-span-5 md:pb-1">
          One recording mixes very different things: spikes (the moments
          individual neurons fire), signals sampled hundreds or thousands of
          times a second, what the animal or person was doing, and labels for
          each trial. Recordings run for minutes or hours, and the neurons or
          channels recorded change from one session to the next. TorchBrain
          turns all of it into training samples for PyTorch.
        </Lead>
      </div>

      <div className="mt-10 tall:mt-14">
        <RecordingAtRest />
      </div>
    </Slide>
  );
}

export default Intro;
