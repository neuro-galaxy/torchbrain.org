import CopyCommand from "../components/CopyCommand";
import { ArrowIcon } from "../components/Icons";
import Nav from "../components/Nav";
import { C, Container, Figure } from "../components/Prose";
import { LINKS, PAPER_URL } from "../lib/content";
import DataFormatFigure from "../figures/DataFormatFigure";
import Lazy from "../sections/Lazy";
import Datasets from "../sections/Datasets";
import { Footer, GetStarted } from "../sections/GetStarted";
import Nested from "../sections/Nested";
import Research from "../sections/Research";
import Pipeline from "../sections/Pipeline";
import Samplers from "../sections/Samplers";
import Why from "../sections/Why";

function Hero() {
  return (
    <div className="pt-9 pb-14 sm:pt-9 sm:pb-16 short:pt-6">
      <Container>
        {PAPER_URL && (
          <a
            href={PAPER_URL}
            className="group mb-3 inline-flex max-w-full items-baseline gap-2 text-[14px] text-mute transition-colors hover:text-ink"
          >
            <span className="font-medium text-ink">Paper</span>
            <span className="truncate">
              TorchBrain: Deep learning on heterogeneous neural datasets with
              PyTorch
            </span>
            <ArrowIcon className="size-3.5 shrink-0 self-center transition-transform group-hover:translate-x-0.5" />
          </a>
        )}
        <h1 className="max-w-[820px] text-[34px] leading-[1.1] font-semibold tracking-[-0.025em] text-balance sm:text-[46px] sm:leading-[1.08] short:max-w-[760px] short:text-[40px]">
          Deep learning on heterogeneous neural datasets, with PyTorch.
        </h1>
        <p className="mt-5 max-w-[700px] text-[16px] leading-[1.6] text-[#2b2f36] sm:text-[17px] short:mt-4">
          TorchBrain is an open-source Python library that provides the missing
          data-handling layer for deep learning on neural data. Recordings are
          indexed by time and read lazily, and everything after the data loader
          is standard PyTorch.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-2.5 short:mt-5">
          <CopyCommand command="pip install torch torch_brain" />
          <a
            href={LINKS.docs}
            className="inline-flex h-11 items-center rounded-md bg-accent px-4 text-[14px] font-medium text-white transition-colors hover:bg-accent-deep"
          >
            Docs
          </a>
          {PAPER_URL && (
            <a
              href={PAPER_URL}
              className="inline-flex h-11 items-center rounded-md border border-[#cfd3d9] px-4 text-[14px] font-medium transition-colors hover:bg-wash"
            >
              Paper
            </a>
          )}
          <a
            href={LINKS.github}
            className="inline-flex h-11 items-center rounded-md border border-[#cfd3d9] px-4 text-[14px] font-medium transition-colors hover:bg-wash"
          >
            GitHub
          </a>
        </div>

        <Figure
          n={1}
          className="mt-8 sm:mt-9 short:mt-6"
          wide
          caption={
            <>
              The TorchBrain data format. Left: a recording stored as a{" "}
              <C>Data</C> object of typed, time-aware fields. Right: one call to{" "}
              <C>data.slice(t_start, t_end)</C> crops every field to the dashed
              window, whatever its sampling rate. The window moves on its own
              (or drag it); the sliced view is recomputed from the synthetic
              recording on every frame.
            </>
          }
        >
          <DataFormatFigure />
        </Figure>
      </Container>
    </div>
  );
}

function Landing() {
  return (
    <div id="top">
      <Nav />
      <main>
        <Hero />
        <Why />
        <Lazy />
        <Samplers />
        <Pipeline />
        <Nested />
        <Datasets />
        <Research />
        <GetStarted />
      </main>
      <Footer />
    </div>
  );
}

export default Landing;
