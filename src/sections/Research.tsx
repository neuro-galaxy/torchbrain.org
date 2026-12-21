import { Container } from "../components/Prose";
import { PAPERS } from "../lib/content";

function Research() {
  return (
    <section id="research" className="scroll-mt-16 border-t border-rule py-12 sm:py-14">
      <Container>
        <div className="grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
          <header>
            <p className="text-[14px] font-medium text-mute">Research</p>
            <h2 className="mt-1.5 text-[26px] leading-[1.18] font-semibold tracking-[-0.02em] text-balance sm:text-[30px]">
              Used in 12 papers and preprints.
            </h2>
            <p className="mt-3 text-[16px] leading-[1.6] text-[#2b2f36]">
              TorchBrain was developed alongside the POYO family of models and
              has since been used in ten more papers and preprints, on
              self-supervised and behavioral pretraining, real-time decoding,
              multimodal modeling and benchmarks. Two of them come from groups
              outside the development team.
            </p>
          </header>
          <ul className="grid gap-x-10 sm:grid-cols-2 lg:pt-2">
            {PAPERS.map((p) => (
              <li
                key={p.name}
                className="border-t border-rule py-3 text-[14.5px] leading-[1.45]"
              >
                <a href={p.url} className="group block">
                  <span className="font-semibold">{p.name}</span>
                  <span className="ml-2 text-[13px] text-mute">{p.venue}</span>
                  <span className="mt-0.5 block text-[#2b2f36] transition-colors group-hover:text-accent">
                    {p.title}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </Container>
    </section>
  );
}

export default Research;
