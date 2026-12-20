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
      <div className="mt-4 grid grid-cols-1 gap-x-12 gap-y-6 md:grid-cols-12 md:items-start">
        <h2 className="text-[34px] leading-[1.08] font-semibold tracking-[-0.025em] text-balance text-white md:col-span-8 md:text-[46px] tall:text-[56px]">
          Neural data is messy.
          <br className="hidden md:inline" /> Training on it shouldn't be.
        </h2>
        <Lead className="md:col-span-4 md:pt-1.5 tall:text-[17px]/7">
          Recordings mix irregular spike times, signals sampled at different
          rates, behavior and annotated trials. The neurons and channels change
          from one session to the next. TorchBrain is the data layer between
          these recordings and PyTorch: it turns all of them into training
          samples, efficiently.
        </Lead>
      </div>

      <div className="mt-12 grid grid-cols-1 gap-x-12 gap-y-8 md:mt-20 md:grid-cols-3 tall:mt-32">
        {DEMANDS.map((d) => (
          <div
            key={d.term}
            className="border-t border-white/[0.18] pt-5 tall:pt-6"
          >
            <div className="text-xl font-semibold tracking-[-0.01em] text-white tall:text-2xl">
              {d.term}
            </div>
            <p className="mt-2 text-[15px]/6 text-gray-300 tall:mt-3 tall:text-base/7">
              {d.body}
            </p>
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
