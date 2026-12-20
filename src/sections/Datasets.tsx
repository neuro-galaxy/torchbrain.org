import { ArrowIcon } from "../components/Icons";
import { BRAINSET_GROUPS, LINKS, NUM_BRAINSETS } from "../lib/content";
import Terminal from "./Terminal";

// Data type of each modality's main signal, as a lane swatch from the figures.
const KIND: Record<string, string> = {
  Spiking: "bg-irregular-fill",
  "Calcium imaging": "bg-regular-fill",
  iEEG: "bg-regular-fill",
  EEG: "bg-regular-fill",
};

function Datasets() {
  return (
    <section id="datasets" className="border-t border-hair">
      <div className="max-w-[1440px] px-5 py-20 sm:px-8 lg:px-10 xl:px-14 lg:py-28">
        <div className="grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
          <div>
            <p className="font-mono text-[12.5px] text-ink3">brainsets</p>
            <h2 className="mt-3 max-w-[26rem] text-[28px] leading-[1.12] font-medium tracking-[-0.02em] sm:text-[36px]">
              {NUM_BRAINSETS} public datasets, one command each.
            </h2>
            <p className="mt-5 max-w-[30rem] text-[15.5px] leading-[1.6] text-ink2">
              <code className="font-mono text-[0.92em] text-ink">
                brainsets prepare
              </code>{" "}
              downloads a dataset from archives such as DANDI and OpenNeuro and
              converts every session to the TorchBrain format. It runs in a
              temporary environment built with uv from dependencies pinned in
              the pipeline, so the environment is the same on every machine.
              Each one comes with a ready{" "}
              <code className="font-mono text-[0.92em] text-ink">Dataset</code>{" "}
              class.
            </p>
            <a
              href={LINKS.pipelineGuide}
              className="mt-6 inline-flex items-center gap-1.5 text-[15px] text-flame hover:underline"
            >
              Read the brainsets guide <ArrowIcon />
            </a>
          </div>
          <div className="min-w-0">
            <Terminal />
          </div>
        </div>

        <div className="mt-16 border-t border-hair lg:mt-20">
          {BRAINSET_GROUPS.map((g) => (
            <div
              key={g.name}
              className="grid gap-3 border-b border-hair py-5 md:grid-cols-[15rem_minmax(0,1fr)] md:gap-8"
            >
              <div className="flex items-center gap-2.5">
                <span
                  className={`size-3 shrink-0 rounded-[3px] border-[1.5px] border-ink ${KIND[g.name] ?? "bg-bg2"}`}
                  aria-hidden
                />
                <h3 className="text-[15px] font-medium text-ink">{g.name}</h3>
                <span className="text-[13px] text-ink3">{g.detail}</span>
              </div>
              <ul className="columns-1 gap-x-10 font-mono text-[12.5px] leading-[1.9] text-ink2 sm:columns-2 min-[1400px]:columns-3">
                {g.brainsets.map((b) => (
                  <li key={b.id} className="break-inside-avoid break-all">
                    {b.id}
                    {b.benchmark && (
                      <span className="ml-2 text-ink3">{b.benchmark}</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="mt-8 text-[14px] text-ink3">
          Benchmarks ready to run: Neural Latents Benchmark, FALCON and
          Neuroprobe.
        </p>
      </div>
    </section>
  );
}

export default Datasets;
