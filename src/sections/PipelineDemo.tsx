import { useRef } from "react";
import { C, Eyebrow, Lead, Slide, Title } from "../components/Section";
import MultiFigure from "../figures/multi/MultiFigure";

function PipelineDemo() {
  const slideRef = useRef<HTMLDivElement | null>(null);
  return (
    <Slide id="multi-dataset" align="top">
      <div ref={slideRef}>
        <div className="grid grid-cols-1 gap-x-12 gap-y-4 md:grid-cols-12 md:items-end">
          <div className="md:col-span-5">
            <Eyebrow>Multi-dataset training</Eyebrow>
            <Title>Train on many datasets with one DataLoader.</Title>
          </div>
          <div className="md:col-span-7">
            <Lead>
              <C>NestedDataset</C> puts several datasets behind one. The same
              sampler then draws windows from every recording, so one batch can
              mix sessions, subjects, labs and recording types.
            </Lead>
          </div>
        </div>
        <div className="mt-6 short:mt-4 tall:mt-8">
          <MultiFigure fitTo={slideRef} />
          <p className="mt-2.5 text-[13px] text-mute">
            The signals are synthetic. Dataset names, sizes and the Perich
            session ids are real.
          </p>
        </div>
      </div>
    </Slide>
  );
}

export default PipelineDemo;
