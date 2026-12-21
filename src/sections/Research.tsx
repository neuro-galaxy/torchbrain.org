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
            since been used in ten more papers and preprints. Two of them come
            from groups outside the development team.
          </p>
        </Lead>
      </header>
      <ul className="drawn mt-10 grid gap-x-3 gap-y-1.5 p-3 sm:mt-12 sm:p-4 lg:grid-cols-2">
        {PAPERS.map((p) => (
          <li key={p.name}>
            <a
              href={p.url}
              className="group grid h-full gap-x-3 sm:grid-cols-[7.5rem_minmax(0,1fr)] rounded-[5px] border border-ink/80 bg-white/80 px-3 py-[7px] transition-colors hover:bg-white"
            >
              <span>
                <span className="font-mono text-[13px] font-bold sm:block">
                  {p.name}
                </span>
                <span className="ml-2 text-[12px] text-mute sm:ml-0 sm:block">
                  {p.venue}
                </span>
              </span>
              <span className="text-[13.5px] leading-[1.4] text-[#2b2f36] group-hover:text-accent">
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
