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

      <div className="flex flex-col items-center px-4 pt-16 text-center md:pt-10">
        <img
          className="h-32 sm:h-36 tall:h-48"
          src="/images/torchbrain.svg"
          alt=""
        />
        <h1 className="mt-6 font-mono text-[40px] leading-none font-bold tracking-[-0.02em] sm:text-5xl tall:mt-8 tall:text-[56px]">
          torch_brain
        </h1>
        <p className="mt-5 max-w-[36rem] text-[17px]/7 text-pretty text-gray-300 sm:text-lg/8 tall:mt-6">
          A PyTorch-friendly open-source library for learning from neural data.
          Helps you write efficient training pipelines and models.
        </p>

        <InstallCommand
          command="pip install torch torch_brain"
          className="mt-7 tall:mt-9"
        />

        <div className="mt-6 flex justify-center gap-7 text-[15px] text-gray-300">
          <a
            className="flex items-center gap-2 transition hover:text-white"
            href={LINKS.github}
          >
            <GitHubIcon /> GitHub
          </a>
          <a
            className="flex items-center gap-2 transition hover:text-white"
            href={LINKS.docs}
          >
            <DocsIcon /> Docs
          </a>
          {PAPER_URL && (
            <a
              className="flex items-center gap-2 transition hover:text-white"
              href={PAPER_URL}
            >
              Paper
            </a>
          )}
        </div>
      </div>

      <div className="grow" />

      <NeuralBand className="mt-8 h-[128px] opacity-80 tall:h-[170px]" />

      <a
        href="#why"
        className="flex flex-col items-center gap-1 self-center pt-5 pb-5 text-sm text-gray-500 transition hover:text-white tall:pb-7"
      >
        Scroll to learn more
        <ChevronDownIcon className="size-4 animate-nudge-down" />
      </a>
    </div>
  );
}

export default Landing;
