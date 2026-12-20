import { A, C, Section, SectionHead } from "../components/Prose";
import { BRAINSETS, type BrainsetRow } from "../lib/brainsets";
import { TYPES } from "../lib/colors";
import { LINKS } from "../lib/content";

const MODALITY_TYPE: Record<BrainsetRow["modality"], keyof typeof TYPES> = {
  Spiking: "irregular",
  "Calcium imaging": "regular",
  iEEG: "regular",
  EEG: "regular",
};

/** A small swatch in the figures' color for the modality's data type. */
function Swatch({ modality }: { modality: BrainsetRow["modality"] }) {
  const t = TYPES[MODALITY_TYPE[modality]];
  return (
    <span
      aria-hidden
      className="inline-block size-2.5 shrink-0 rounded-[2px] border border-ink"
      style={{ background: t.fill }}
    />
  );
}

function Datasets() {
  return (
    <Section id="brainsets">
      <SectionHead
        layout="split"
        label="Public datasets"
        title="Fourteen public datasets ship as preprocessing pipelines."
      >
        <p>
          Each pipeline builds a manifest of the raw files, downloads them and
          converts them to the TorchBrain format. The <C>brainsets</C> command
          runs it in an isolated, temporary environment built with <C>uv</C>{" "}
          from dependencies pinned in the pipeline file, so dataset-specific
          requirements stay out of your environment. Each brainset comes with a
          ready <C>Dataset</C> class.
        </p>
        <div className="inline-flex max-w-full items-center overflow-x-auto rounded-md border border-rule bg-wash px-4 py-2.5 font-mono text-[13px]">
          <span className="text-faint select-none">$&nbsp;</span>
          <span className="font-semibold">brainsets</span>
          &nbsp;prepare&nbsp;
          <span className="text-mute">&lt;brainset_id&gt;</span>
        </div>
      </SectionHead>

      {/* table, from md up */}
      <table className="mt-10 hidden w-full border-collapse text-left text-[14px] lg:table">
        <thead>
          <tr className="border-y border-ink text-[13px] text-mute">
            <th className="py-2.5 pr-4 font-medium">Brainset id</th>
            <th className="py-2.5 pr-4 font-medium">Modality</th>
            <th className="py-2.5 pr-4 font-medium">
              <span className="font-mono text-[12px]">Dataset</span> class
            </th>
            <th className="py-2.5 pr-4 font-medium">Benchmark</th>
            <th className="py-2.5 font-medium">Source</th>
          </tr>
        </thead>
        <tbody>
          {BRAINSETS.map((b, i) => {
            const groupStart =
              i > 0 && BRAINSETS[i - 1].modality !== b.modality;
            return (
              <tr
                key={b.id}
                className={`border-b ${groupStart ? "border-t border-t-[#bfc4cb]" : ""} border-rule`}
              >
                <td className="py-2 pr-4 font-mono text-[12.5px]">{b.id}</td>
                <td className="py-2 pr-4 whitespace-nowrap">
                  <span className="flex items-center gap-2">
                    <Swatch modality={b.modality} />
                    {b.modality}
                  </span>
                </td>
                <td className="py-2 pr-4 font-mono text-[12.5px] text-mute">
                  {b.cls}
                </td>
                <td className="py-2 pr-4">{b.benchmark ?? ""}</td>
                <td className="py-2 whitespace-nowrap">
                  <a
                    className="hair-link text-mute hover:text-ink"
                    href={b.source.href}
                  >
                    {b.source.label}
                  </a>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {/* list, on phones */}
      <ul className="mt-8 border-t border-ink lg:hidden">
        {BRAINSETS.map((b) => (
          <li key={b.id} className="border-b border-rule py-3">
            <div className="font-mono text-[12.5px] break-all">{b.id}</div>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13.5px] text-mute">
              <Swatch modality={b.modality} />
              <span className="text-ink">{b.modality}</span>
              {b.benchmark && <span>· {b.benchmark} benchmark</span>}
              <span>
                ·{" "}
                <a className="hair-link" href={b.source.href}>
                  {b.source.label}
                </a>
              </span>
            </div>
            <div className="mt-0.5 font-mono text-[12px] text-mute">
              {b.cls}
            </div>
          </li>
        ))}
      </ul>

      <p className="mt-6 text-[15px]">
        <A href={LINKS.pipelineGuide}>Read the brainsets guide</A>
      </p>
    </Section>
  );
}

export default Datasets;
