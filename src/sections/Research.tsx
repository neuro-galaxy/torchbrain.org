import { PAPERS } from "../lib/content";

function Research() {
  return (
    <section id="research" className="border-t border-hair">
      <div className="grid max-w-[1440px] gap-10 px-5 py-20 sm:px-8 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-16 lg:px-10 lg:py-28">
        <div>
          <p className="font-mono text-[12.5px] text-ink3">Research</p>
          <h2 className="mt-3 max-w-[22rem] text-[28px] leading-[1.12] font-medium tracking-[-0.02em] sm:text-[36px]">
            Used in {PAPERS.length} papers and preprints.
          </h2>
          <p className="mt-5 max-w-[26rem] text-[15.5px] leading-[1.6] text-ink2">
            TorchBrain was developed alongside the POYO family of models. Ten
            more papers have used it since, two of them (iMINDBench and NTT)
            from groups outside the development team. It was taught at the
            COSYNE 2025 tutorial on Transformers in Neuroscience and at
            NeuroDataReHack 2026.
          </p>
        </div>
        <ol className="border-t border-hair">
          {PAPERS.map((p) => (
            <li key={p.name} className="border-b border-hair">
              <a
                href={p.url}
                className="group grid grid-cols-[1fr_auto] gap-x-6 gap-y-1 py-3.5 sm:grid-cols-[8.5rem_1fr_auto] sm:items-baseline"
              >
                <span className="font-medium text-ink transition-colors group-hover:text-flame">
                  {p.name}
                </span>
                <span className="tnum order-last col-span-2 text-[14px] leading-snug text-ink2 sm:order-none sm:col-span-1">
                  {p.title}
                </span>
                <span className="tnum text-right font-mono text-[12px] whitespace-nowrap text-ink3">
                  {p.venue}
                </span>
              </a>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export default Research;
