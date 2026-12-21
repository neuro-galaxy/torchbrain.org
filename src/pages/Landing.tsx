import CopyCommand from "../components/CopyCommand";
import Listing from "../components/Listing";
import Nav from "../components/Nav";
import {
  C,
  Container,
  Eyebrow,
  Figure,
  Headline,
  Lead,
  More,
  Section,
} from "../components/Prose";
import DataFormatFigure from "../figures/DataFormatFigure";
import HeroStrip from "../figures/HeroStrip";
import { LINKS } from "../lib/content";
import Datasets from "../sections/Datasets";
import { Footer, Join } from "../sections/GetStarted";
import Lazy from "../sections/Lazy";
import Nested from "../sections/Nested";
import Pipeline from "../sections/Pipeline";
import Research from "../sections/Research";
import Samplers from "../sections/Samplers";
import Why from "../sections/Why";

function Hero() {
  return (
    <div className="flex min-h-[calc(100svh-57px)] flex-col justify-between pt-12 pb-10 sm:pt-20 sm:pb-14 short:pt-9 short:pb-8">
      <Container>
        <img
          src="/images/torchbrain.svg"
          alt=""
          width={64}
          height={64}
          className="size-12 sm:size-16 short:size-12"
        />
        <h1 className="mt-6 max-w-[1040px] text-[42px] leading-[1.02] font-semibold tracking-[-0.04em] text-balance sm:mt-8 sm:text-[64px] lg:text-[80px] lg:leading-[0.98] short:mt-5 short:text-[64px]">
          Train deep learning models on neural recordings.
        </h1>
        <p className="mt-7 max-w-[640px] text-[17px] leading-[1.58] text-[#2b2f36] sm:mt-8 sm:text-[19px] short:mt-5 short:max-w-[740px] short:text-[17px]">
          TorchBrain is an open-source PyTorch library for training models on
          brain recordings. It keeps every signal of a recording on one
          timeline, reads from disk only what each training sample needs, and
          feeds a standard PyTorch <C>DataLoader</C>.
        </p>
        <div className="mt-7 flex flex-wrap items-center gap-2.5 short:mt-5">
          <CopyCommand command="pip install torch torch_brain" />
          <a href={LINKS.docs} className="btn btn-primary">
            Docs
          </a>
          <a href={LINKS.github} className="btn">
            GitHub
          </a>
        </div>
      </Container>
      <div className="mt-12 sm:mt-14 short:mt-8">
        <HeroStrip />
      </div>
    </div>
  );
}

const SLICE_PY = `window = data.slice(start, end)  # every field, cropped to [start, end)
window.spikes.timestamps         # spike times, now relative to start`;

/** The data format: headline across the page, the figure, then the words. */
function OneTimeline() {
  return (
    <Section id="data-format">
      <header>
        <Eyebrow>Data format</Eyebrow>
        <Headline>Crop every signal to the same time window.</Headline>
      </header>
      <Figure className="slice-fig mt-9 sm:mt-10">
        <DataFormatFigure />
      </Figure>
      <div className="mt-8 grid gap-x-14 gap-y-6 sm:mt-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <Lead className="max-w-[520px]">
          <p>
            A recording is one <C>Data</C> object. Spike times stay spike times,
            sampled signals keep their own sampling rate, and trials are
            intervals. Ask for a time window and every signal is cropped to it
            together.
          </p>
        </Lead>
        <div className="min-w-0">
          <Listing code={SLICE_PY} />
          <More href={LINKS.dataGuide} className="mt-4">
            Read the data format guide
          </More>
        </div>
      </div>
    </Section>
  );
}

function Landing() {
  return (
    <div id="top">
      <Nav />
      <main>
        <Hero />
        <Why />
        <OneTimeline />
        <Lazy />
        <Samplers />
        <Nested />
        <Pipeline />
        <Datasets />
        <Research />
        <Join />
      </main>
      <Footer />
    </div>
  );
}

export default Landing;
