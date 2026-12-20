import Footer from "../components/Footer";
import InstallCommand from "../components/InstallCommand";
import NavBar from "../components/NavBar";
import Brainsets from "../sections/Brainsets";
import Intro from "../sections/Intro";
import JoinUs from "../sections/JoinUs";
import LazyDemo from "../sections/LazyDemo";
import PipelineDemo from "../sections/PipelineDemo";
import Research from "../sections/Research";
import SamplerDemo from "../sections/SamplerDemo";
import SliceDemo from "../sections/SliceDemo";
import { useSectionSnap } from "../lib/sectionSnap";
import "./Landing.css";

function Landing() {
  useSectionSnap();

  return (
    <div id="top">
      <NavBar />
      <Hero />
      <main>
        <Intro />
        <Divider />
        <SliceDemo />
        <LazyDemo />
        <Divider />
        <SamplerDemo />
        <PipelineDemo />
        <Divider />
        <Brainsets />
        <Divider />
        <Research />
        <JoinUs />
      </main>
      <Footer />
    </div>
  );
}

function Hero() {
  return (
    <div data-snap className="flex flex-col min-h-svh">
      <div className="grow"></div>

      <div className="flex flex-col gap-8 sm:gap-10 pt-20 sm:pt-24 px-4 items-center text-center">
        <img
          className="h-40 sm:h-52 md:h-60 custom-logo-glow"
          src="/images/torchbrain.svg"
        ></img>
        <div className="font-mono font-extrabold text-4xl sm:text-5xl">
          torch_brain
        </div>
        <div className="text-lg/8 sm:text-xl/8">
          A PyTorch-friendly open-source library for learning from Neural Data.{" "}
          <br className="hidden sm:inline" />
          Helps you write efficient training pipelines and models.
        </div>

        <div className="flex justify-center">
          <InstallCommand command="pip install torch torch_brain" />
        </div>

        <div className="flex justify-center gap-8 text-lg sm:text-xl text-gray-300">
          <a
            className="flex items-center gap-2 hover:text-white transition"
            href="https://github.com/neuro-galaxy/torch_brain"
          >
            <i className="fa-brands fa-github"></i> GitHub
          </a>
          <a
            className="flex items-center gap-2 hover:text-white transition"
            href="https://torch-brain.readthedocs.io/en/latest/"
          >
            <i className="fa-solid fa-book"></i> Docs
          </a>
        </div>
      </div>

      <div className="grow"></div>

      <a
        href="#why"
        className="flex flex-col items-center gap-2 mt-20 mb-6 text-gray-400 hover:text-white transition self-center"
      >
        <span className="text-base sm:text-lg">Scroll to learn more</span>
        <i
          className="fa-solid fa-chevron-down animate-nudge-down"
          aria-hidden
        ></i>
      </a>
    </div>
  );
}

function Divider() {
  return (
    <div
      className="mx-auto h-px max-w-6xl bg-gradient-to-r from-transparent via-white/10 to-transparent"
      aria-hidden
    />
  );
}

export default Landing;
