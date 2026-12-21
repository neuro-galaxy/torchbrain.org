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
        <ul className="mt-6 overflow-hidden rounded-[12px] border-2 border-ink bg-[#f8f8f8]">
          {PAPERS.map((p, i) => (
            <li key={p.name} className={i ? "border-t border-[#d9dce1]" : ""}>
              <a
                href={p.url}
                className="group grid grid-cols-[minmax(0,1fr)] gap-x-6 gap-y-0.5 px-5 py-2 transition-colors hover:bg-white sm:grid-cols-[150px_minmax(0,1fr)_auto] sm:items-baseline"
              >
                <span className="font-mono text-[13.5px] font-bold">
                  {p.name}
                </span>
                <span className="text-[14px] leading-[1.45] text-[#2b2f36] group-hover:text-accent">
                  {p.title}
                </span>
                <span className="text-[13px] whitespace-nowrap text-mute">
                  {p.venue}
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
