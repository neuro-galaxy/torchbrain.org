import { Eyebrow, Headline, Lead, Section } from "../components/Prose";
import { PAPERS } from "../lib/content";

function Research() {
  return (
    <Section id="research">
      <header className="grid gap-x-14 gap-y-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div>
          <Eyebrow>Research</Eyebrow>
          <Headline>Used in 12 papers and preprints.</Headline>
        </div>
        <Lead className="max-w-[600px] lg:pt-[36px]">
          <p>
            TorchBrain was developed alongside the POYO family of models and has
            since been used in ten more papers and preprints, on self-supervised
            and behavioral pretraining, real-time decoding, multimodal modeling
            and benchmarks. Two of them come from groups outside the development
            team.
          </p>
        </Lead>
      </header>
      <ul className="drawn mt-10 grid gap-2 p-3 sm:mt-12 sm:p-4 md:grid-cols-2 md:gap-x-2 lg:grid-cols-3">
        {PAPERS.map((p) => (
          <li key={p.name}>
            <a
              href={p.url}
              className="group block h-full rounded-[6px] border border-ink/80 bg-white px-3.5 py-2.5 transition-colors hover:bg-[#fff8f5]"
            >
              <span className="flex items-baseline justify-between gap-4">
                <span className="font-mono text-[13.5px] font-bold">
                  {p.name}
                </span>
                <span className="shrink-0 text-[12px] text-mute">
                  {p.venue}
                </span>
              </span>
              <span className="mt-1 block text-[14px] leading-[1.4] text-[#2b2f36] group-hover:text-accent">
                {p.title}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </Section>
  );
}

export default Research;
