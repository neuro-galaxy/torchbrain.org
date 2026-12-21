import { Container } from "../components/Prose";
import { PAPERS } from "../lib/content";
import { Eyebrow, Headline } from "./Zooms";

function Research() {
  return (
    <section id="research" className="scroll-mt-16 py-8 sm:py-9">
      <Container>
        <header className="grid grid-cols-[minmax(0,1fr)] items-start gap-x-14 gap-y-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,620px)]">
          <div>
            <Eyebrow>Research</Eyebrow>
            <Headline>Used in 12 papers and preprints.</Headline>
          </div>
          <p className="text-[16.5px] leading-[1.6] text-[#2b2f36] lg:pt-[30px]">
            TorchBrain was developed alongside the POYO family of models and has
            since been used in ten more papers and preprints, on self-supervised
            and behavioral pretraining, real-time decoding, multimodal modeling
            and benchmarks. Two of them come from groups outside the development
            team.
          </p>
        </header>
        <ul className="mt-7 grid grid-cols-[minmax(0,1fr)] gap-x-12 md:grid-cols-2">
          {PAPERS.map((p) => (
            <li key={p.name} className="border-t border-rule">
              <a href={p.url} className="group block py-2.5">
                <span className="font-mono text-[13.5px] font-bold">
                  {p.name}
                </span>
                <span className="ml-2.5 text-[13px] text-mute">{p.venue}</span>
                <span className="mt-0.5 block text-[14.5px] leading-[1.45] text-[#2b2f36] group-hover:text-accent">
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
