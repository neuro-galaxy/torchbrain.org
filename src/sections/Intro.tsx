import type { ReactNode } from "react";
import { ArrowRightIcon } from "../components/Icons";
import { C, Eyebrow, Lead, Slide } from "../components/Section";

const DEMANDS: { term: string; body: ReactNode; href: string; link: string }[] =
  [
    {
      term: "Efficient",
      body: (
        <>
          Only the time window and signals that a sample needs are read from
          disk.
        </>
      ),
      href: "#lazy",
      link: "Lazy loading",
    },
    {
      term: "Flexible",
      body: (
        <>
          Change the window length, model inputs or architecture without
          reprocessing your data.
        </>
      ),
      href: "#samplers",
      link: "Samplers",
    },
    {
      term: "PyTorch-native",
      body: (
        <>
          Datasets and samplers plug into a standard <C>DataLoader</C>.
          Everything after it is plain PyTorch.
        </>
      ),
      href: "#multi-dataset",
      link: "Multi-dataset training",
    },
  ];

function Intro() {
  return (
    <Slide id="why">
      <Eyebrow>Why TorchBrain</Eyebrow>
      <h2 className="mt-4 text-[34px] leading-[1.08] font-semibold tracking-[-0.025em] text-balance text-white md:text-[50px] tall:text-[62px]">
        Neural data is messy.
        <br className="hidden md:inline" /> Training on it shouldn't be.
      </h2>
      <Lead className="mt-6 max-w-[62ch] tall:mt-8">
        Recordings mix irregular spike times, signals sampled at different
        rates, behavior and annotated trials. The neurons and channels change
        from one session to the next. TorchBrain is the data layer between these
        recordings and PyTorch: it turns all of them into training samples,
        efficiently.
      </Lead>

      <div className="mt-12 grid grid-cols-1 gap-x-12 gap-y-8 md:mt-16 md:grid-cols-3 tall:mt-24">
        {DEMANDS.map((d) => (
          <div key={d.term} className="border-t border-white/[0.14] pt-5">
            <div className="text-lg font-semibold text-white">{d.term}</div>
            <p className="mt-2 text-[15px]/6 text-gray-300">{d.body}</p>
            <a
              href={d.href}
              className="mt-3 inline-flex items-center gap-1.5 text-sm text-gray-500 transition hover:text-flame"
            >
              {d.link}
              <ArrowRightIcon className="size-3" />
            </a>
          </div>
        ))}
      </div>
    </Slide>
  );
}

export default Intro;
