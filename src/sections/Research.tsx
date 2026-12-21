import { Eyebrow, Headline, Lead, Section } from "../components/Prose";
import { PAPERS } from "../lib/content";

function Research() {
  return (
    <Section id="research">
      <header className="max-w-[760px]">
        <Eyebrow>Research</Eyebrow>
        <Headline>Used in 12 papers and preprints.</Headline>
        <Lead className="mt-4">
          <p>
            TorchBrain was developed alongside the POYO family of models and has
            since been used in ten more papers and preprints. Two of them come
            from groups outside the development team.
          </p>
        </Lead>
      </header>
      {/* A plain list on hairlines, in two columns. */}
      <ul className="mt-9 grid sm:mt-10 lg:grid-cols-2 lg:gap-x-14">
        {PAPERS.map((p) => (
          <li key={p.name} className="border-t border-rule">
            <a
              href={p.url}
              className="group grid gap-x-4 py-3 sm:grid-cols-[8.5rem_minmax(0,1fr)]"
            >
              <span className="font-mono text-[13.5px] font-bold">
                {p.name}
              </span>
              <span>
                <span className="block text-[14.5px] leading-[1.4] text-[#2b2f36] underline-offset-[3px] group-hover:text-accent group-hover:underline">
                  {p.title}
                </span>
                <span className="mt-0.5 block text-[12.5px] whitespace-nowrap text-mute">
                  {p.venue}
                </span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </Section>
  );
}

export default Research;
