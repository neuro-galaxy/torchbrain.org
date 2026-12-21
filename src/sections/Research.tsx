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

      {/* the papers, in one drawn box with rows */}
      <div className="mt-5 rounded-[12px] border-2 border-ink bg-box px-3 pt-2.5 pb-3 short:mt-3 short:pt-2 short:pb-2 tall:mt-10">
        <div className="px-1 font-mono text-[19px] font-bold text-ink tall:text-[21px]">
          papers
        </div>
        <div className="mt-2 grid grid-cols-1 gap-x-3 gap-y-0 lg:grid-cols-2">
          {columns.map((papers, c) => (
            <ul
              key={c}
              className={`overflow-hidden rounded-[6px] border-[1.5px] border-ink bg-white ${c === 1 ? "max-lg:mt-[-1.5px] max-lg:rounded-t-none max-lg:border-t-0" : "max-lg:rounded-b-none"}`}
            >
              {papers.map((p, i) => (
                <li
                  key={p.name}
                  className={i > 0 ? "border-t border-[#d9dce1]" : ""}
                >
                  <a
                    href={p.url}
                    title={p.title}
                    className="group block px-3 py-1.5 transition-colors hover:bg-irregular short:py-1 tall:py-2.5"
                  >
                    <div className="flex items-baseline justify-between gap-4">
                      <span className="font-mono text-[13.5px] font-bold text-ink transition-colors group-hover:text-accent">
                        {p.name}
                      </span>
                      <span className="shrink-0 font-mono text-[11.5px] text-mute">
                        {p.venue}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[12.5px] leading-[17px] text-pretty text-mute md:min-h-[34px] short:min-h-[32px] short:text-[12px] short:leading-[16px] tall:text-[13px] tall:leading-[18px] tall:min-h-[36px]">
                      {p.title}
                    </div>
                  </a>
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>
    </Slide>
  );
}

export default Research;
