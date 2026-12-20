import { Section, SectionHead } from "../components/Prose";
import { PAPERS } from "../lib/content";

function Research() {
  return (
    <Section id="research">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] lg:gap-16">
        <SectionHead
          label="Research using TorchBrain"
          title="Developed alongside the POYO models, and used in ten further papers."
        >
          <p className="text-[15.5px]">
            The work spans self-supervised and behavioral pretraining,
            real-time decoding, multimodal modeling and benchmarks. Two of
            these papers, iMINDBench and NTT, come from groups outside the
            TorchBrain team.
          </p>
        </SectionHead>
        <ol className="border-t border-ink lg:mt-1">
          {PAPERS.map((p, i) => (
            <li
              key={p.name}
              className="grid grid-cols-[2.25rem_minmax(0,1fr)] gap-x-2 border-b border-rule py-3 text-[15px] leading-[1.5]"
            >
              <span className="pt-px font-mono text-[12.5px] text-faint tnum">
                [{i + 1}]
              </span>
              <span>
                <span className="font-semibold">{p.name}.</span>{" "}
                <a className="prose-link" href={p.url}>
                  {p.title}.
                </a>{" "}
                <span className="text-mute italic">{p.venue}.</span>
              </span>
            </li>
          ))}
        </ol>
      </div>
    </Section>
  );
}

export default Research;
