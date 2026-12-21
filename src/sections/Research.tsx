import { Container } from "../components/Prose";
import { PAPERS } from "../lib/content";
import { Eyebrow, Headline } from "./Zooms";

function Research() {
  return (
    <section id="research" className="scroll-mt-16 py-14 sm:py-20">
      <Container>
        <header className="max-w-[760px]">
          <Eyebrow>Research</Eyebrow>
          <Headline>Used in 12 papers and preprints.</Headline>
          <p className="mt-4 max-w-[680px] text-[17px] leading-[1.6] text-[#2b2f36]">
            TorchBrain was developed alongside the POYO family of models and has
            since been used in ten more papers and preprints, on self-supervised
            and behavioral pretraining, real-time decoding, multimodal modeling
            and benchmarks. Two of them come from groups outside the development
            team.
          </p>
        </header>
        <ul className="mt-10 grid overflow-hidden rounded-[12px] border-2 border-ink bg-[#f8f8f8] sm:grid-cols-2 lg:grid-cols-3">
          {PAPERS.map((p) => (
            <li
              key={p.name}
              className="-mt-px -ml-px border-t border-l border-[#d9dce1]"
            >
              <a
                href={p.url}
                className="group block h-full px-5 py-4 transition-colors hover:bg-white"
              >
                <span className="flex items-baseline justify-between gap-3">
                  <span className="font-mono text-[14px] font-bold">
                    {p.name}
                  </span>
                  <span className="text-[12.5px] text-mute">{p.venue}</span>
                </span>
                <span className="mt-1 block text-[14px] leading-[1.45] text-[#2b2f36] group-hover:text-accent">
                  {p.title}
                </span>
              </a>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}

export default Research;
