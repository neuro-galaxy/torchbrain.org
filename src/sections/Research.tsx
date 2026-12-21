import { Eyebrow, Lead, Slide, Title } from "../components/Section";
import { PAPERS } from "../lib/content";

function Research() {
  const half = Math.ceil(PAPERS.length / 2);
  const columns = [PAPERS.slice(0, half), PAPERS.slice(half)];
  return (
    <Slide id="research" align="top">
      <div className="grid grid-cols-1 gap-x-12 gap-y-4 md:grid-cols-12 md:items-end">
        <div className="md:col-span-6">
          <Eyebrow>Research</Eyebrow>
          <Title>{`Used in ${PAPERS.length} papers and preprints.`}</Title>
        </div>
        <div className="md:col-span-6">
          <Lead>
            TorchBrain was developed alongside the POYO family of models and has
            since been used in ten more papers and preprints, on self-supervised
            and behavioral pretraining, real-time decoding, multimodal modeling
            and benchmarks. Two of them come from groups outside the development
            team.
          </Lead>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-x-12 tall:mt-12 lg:grid-cols-2">
        {columns.map((papers, c) => (
          <ul
            key={c}
            className={`border-ink ${c === 0 ? "border-t-[1.5px]" : "lg:border-t-[1.5px]"}`}
          >
            {papers.map((p) => (
              <li key={p.name} className="border-b border-rule">
                <a
                  href={p.url}
                  title={p.title}
                  className="group block py-2 tall:py-3"
                >
                  <div className="flex items-baseline justify-between gap-4">
                    <span className="font-mono text-[14px] font-bold text-ink transition-colors group-hover:text-accent">
                      {p.name}
                    </span>
                    <span className="shrink-0 font-mono text-[12px] text-faint">
                      {p.venue}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[12.5px] leading-[17px] text-pretty text-mute md:min-h-[34px] tall:text-[13px] tall:leading-[18px] tall:min-h-[36px] transition-colors group-hover:text-body">
                    {p.title}
                  </div>
                </a>
              </li>
            ))}
          </ul>
        ))}
      </div>
    </Slide>
  );
}

export default Research;
