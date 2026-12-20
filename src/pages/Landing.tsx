import CopyCommand from "../components/CopyCommand";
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
    <div className="pt-10 pb-16 sm:pt-12 sm:pb-24">
      <Container>
        <h1 className="max-w-[820px] text-[34px] leading-[1.1] font-semibold tracking-[-0.025em] text-balance sm:text-[46px] sm:leading-[1.08]">
          Deep learning on heterogeneous neural datasets, with PyTorch.
        </h1>
        <div className="mt-5 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between lg:gap-10">
          <p className="max-w-[590px] text-[16px] leading-[1.6] text-[#2b2f36] sm:text-[17px]">
            TorchBrain is an open-source Python library that provides the
            missing data-handling layer for deep learning on neural data.
            Recordings are indexed by time and read lazily, and everything after
            the data loader is standard PyTorch.
          </p>
          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            <CopyCommand command="pip install torch torch_brain" />
            <a
              href={LINKS.docs}
              className="inline-flex h-11 items-center rounded-md bg-ink px-4 text-[14px] font-medium text-white transition-colors hover:bg-[#2b2f36]"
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
        </div>

        <Figure
          n={1}
          className="mt-9 sm:mt-10"
          caption={
            <>
              The TorchBrain data format. Left: a recording stored as a{" "}
              <C>Data</C> object containing typed, time-aware fields. Right: a
              single call to <C>data.slice(t_start, t_end)</C> crops every field
              to the dashed window, whatever its sampling rate. Here the window
              moves on its own and the sliced view is recomputed from the
              (synthetic) recording on every frame.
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
