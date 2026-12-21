import Footer from "../components/Footer";
import { DocsIcon, GitHubIcon, ChevronDownIcon } from "../components/Icons";
import InstallCommand from "../components/InstallCommand";
import NavBar from "../components/NavBar";
import NeuralBand from "../components/NeuralBand";
import { LINKS, PAPER_URL } from "../lib/content";
import { useSectionSnap } from "../lib/sectionSnap";
import Brainsets from "../sections/Brainsets";
import Intro from "../sections/Intro";
import JoinUs from "../sections/JoinUs";
import LazyDemo from "../sections/LazyDemo";
import PipelineDemo from "../sections/PipelineDemo";
import PlainPyTorch from "../sections/PlainPyTorch";
import Research from "../sections/Research";
import SamplerDemo from "../sections/SamplerDemo";
import SliceDemo from "../sections/SliceDemo";

function Landing() {
  useSectionSnap();

  return (
    <div id="top">
      <NavBar />
      <Hero />
      <main>
        <Intro />
        <SliceDemo />
        <LazyDemo />
        <SamplerDemo />
        <PipelineDemo />
        <PlainPyTorch />
        <Brainsets />
        <Research />
        <JoinUs />
      </main>
      <Footer />
    </div>
  );
}

function Hero() {
  return (
    <div data-snap className="relative flex min-h-svh flex-col overflow-hidden">
      <div className="grow" />

      <div className="flex flex-col items-center px-5 pt-14 text-center md:pt-8">
        <img
          className="h-32 sm:h-40 tall:h-52"
          src="/images/torchbrain.svg"
          alt=""
        />
        <h1 className="mt-5 font-mono text-[40px] leading-none font-bold tracking-[-0.03em] text-ink sm:text-[52px] tall:mt-7 tall:text-[60px]">
          torch_brain
        </h1>
        <p className="mt-5 max-w-[40rem] text-[17px]/[1.6] text-pretty text-body sm:text-[19px]/[1.6] tall:mt-6">
          A PyTorch-friendly open-source library for learning from neural data.
          Helps you write efficient training pipelines and models.
        </p>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3 tall:mt-9">
          <InstallCommand command="pip install torch torch_brain" />
          <div className="flex gap-3">
            <a
              className="flex h-11 items-center gap-2 rounded-[8px] border-[1.5px] border-ink bg-accent px-4 text-[15px] font-semibold text-white transition-colors hover:bg-accent-deep"
              href={LINKS.docs}
            >
              <DocsIcon /> Docs
            </a>
            <a
              className="flex h-11 items-center gap-2 rounded-[8px] border-[1.5px] border-ink bg-white px-4 text-[15px] font-medium text-ink transition-colors hover:bg-box"
              href={LINKS.github}
            >
              <GitHubIcon /> GitHub
            </a>
            {PAPER_URL && (
              <a
                className="flex h-11 items-center gap-2 rounded-[8px] border-[1.5px] border-ink bg-white px-4 text-[15px] font-medium text-ink transition-colors hover:bg-box"
                href={PAPER_URL}
              >
                Paper
              </a>
            )}
          </div>
        </div>
      </div>

      <div className="grow" />

      <div className="px-5 sm:px-8">
        <NeuralBand className="mx-auto mt-8 h-[96px] max-w-[1200px] tall:h-[124px]" />
      </div>

      <a
        href="#why"
        className="flex flex-col items-center gap-1 self-center pt-4 pb-4 text-[13px] text-faint transition-colors hover:text-ink tall:pb-6"
      >
        Scroll to learn more
        <ChevronDownIcon className="size-4 animate-nudge-down" />
      </a>
    </div>
  );
}

export default Landing;
