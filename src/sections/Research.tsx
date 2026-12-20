import { Eyebrow, Lead, Slide, Title } from "../components/Section";
import { PAPERS } from "../lib/content";

function Research() {
  const half = Math.ceil(PAPERS.length / 2);
  const columns = [PAPERS.slice(0, half), PAPERS.slice(half)];
  return (
    <Slide id="research" align="top">
      <div className="grid grid-cols-1 gap-x-12 gap-y-4 md:grid-cols-12 md:items-start">
        <div className="md:col-span-6">
          <Eyebrow>Research</Eyebrow>
          <Title>{`Used in ${PAPERS.length} papers and preprints.`}</Title>
        </div>
        <div className="md:col-span-6">
          <Lead>
            TorchBrain was developed alongside the POYO family of models and has
            since been used in ten more papers and preprints, on self-supervised
            and behavioral pretraining, real-time decoding, multimodal modeling
            and benchmarks. Two of them, iMINDBench and NTT, come from groups
            outside the development team.
          </Lead>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-x-12 tall:mt-12 lg:grid-cols-2">
        {columns.map((papers, c) => (
          <ul
            key={c}
            className={`border-white/[0.1] ${c === 0 ? "border-t" : "lg:border-t"}`}
          >
            {papers.map((p) => (
              <li key={p.name} className="border-b border-white/[0.1]">
                <a
                  href={p.url}
                  title={p.title}
                  className="group block py-2 tall:py-3"
                >
                  <div className="flex items-baseline justify-between gap-4">
                    <span className="font-semibold text-white transition group-hover:text-flame">
                      {p.name}
                    </span>
                    <span className="shrink-0 font-mono text-xs text-gray-500">
                      {p.venue}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[12.5px] leading-[17px] text-pretty text-gray-400 md:min-h-[34px] tall:text-[13px] tall:leading-[18px] tall:min-h-[36px] transition group-hover:text-gray-300">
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
