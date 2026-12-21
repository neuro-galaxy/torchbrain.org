import { Button } from "../components/Button";
import CopyCommand from "../components/CopyCommand";
import { C, Container } from "../components/Prose";
import HeroStrip from "../figures/HeroStrip";
import { LINKS, PAPER_URL } from "../lib/content";

/** The first screen: simple and immediate. */
function Hero() {
  return (
    <section className="flex min-h-[calc(100svh-56px)] flex-col">
      <Container className="flex flex-1 flex-col justify-center py-10 sm:py-12">
        <img
          src="/images/torchbrain.svg"
          alt=""
          width={64}
          height={64}
          className="size-12 sm:size-16 short:size-12"
        />
        <h1 className="mt-6 max-w-[1100px] text-[42px] leading-[1.04] font-semibold tracking-[-0.035em] text-balance sm:mt-8 sm:text-[72px] short:mt-5 short:text-[60px]">
          Train one model on recordings from many labs.
        </h1>
        <p className="mt-5 max-w-[760px] text-[17px] leading-[1.55] text-[#2b2f36] sm:mt-7 sm:text-[19px] short:mt-5 short:max-w-[700px] short:text-[17.5px]">
          TorchBrain is an open-source PyTorch library for training models on
          brain recordings. It keeps every signal of a recording on one
          timeline, reads from disk only what each training sample needs, and
          feeds a standard PyTorch <C>DataLoader</C>.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-3 short:mt-6">
          <CopyCommand command="pip install torch torch_brain" />
          <Button href={LINKS.docs} primary>
            Docs
          </Button>
          <Button href={LINKS.github}>GitHub</Button>
          {PAPER_URL && <Button href={PAPER_URL}>Paper</Button>}
        </div>
      </Container>
      <Container className="pb-8 sm:pb-10 short:pb-6">
        <HeroStrip />
      </Container>
    </section>
  );
}

export default Hero;
