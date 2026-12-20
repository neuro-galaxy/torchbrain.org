import { C, Section, SectionHead } from "../components/Prose";

const DEMANDS = [
  {
    n: "1",
    title: "Efficient",
    body: (
      <>
        Training reads short windows from long recordings. Loading a sample
        should read only the time window and signals it needs, not the whole
        file.
      </>
    ),
  },
  {
    n: "2",
    title: "Flexible",
    body: (
      <>
        Changing the window length, the input representation or the model should
        not mean reprocessing the data or rewriting the training code.
      </>
    ),
  },
  {
    n: "3",
    title: "PyTorch-native",
    body: (
      <>
        Datasets and samplers follow PyTorch's interfaces, so they plug into the
        standard <C>DataLoader</C>, with its worker processes, prefetching and
        pinned memory.
      </>
    ),
  },
];

function Why() {
  return (
    <Section id="why">
      <SectionHead
        layout="split"
        label="Why a data layer"
        title="A single recording mixes spike times, signals sampled at different rates, behavior and trials."
      >
        <p>
          The set of neurons or channels changes from one session to the next.
          Recordings last minutes to hours, but models train on short windows
          sampled at random. General deep learning tools, built around images,
          text and audio, assume none of this. A data layer for neural
          recordings has to meet three demands.
        </p>
      </SectionHead>

      <div className="mt-12 grid gap-x-12 gap-y-8 border-t border-ink pt-6 sm:grid-cols-3">
        {DEMANDS.map((d) => (
          <div key={d.n}>
            <h3 className="flex items-baseline gap-3 text-[17px] font-semibold">
              <span className="font-mono text-[13px] font-normal text-faint">
                ({d.n})
              </span>
              {d.title}
            </h3>
            <p className="mt-2 text-[15.5px] leading-[1.6] text-[#2b2f36]">
              {d.body}
            </p>
          </div>
        ))}
      </div>
    </Section>
  );
}

export default Why;
