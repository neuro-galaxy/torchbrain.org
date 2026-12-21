import { A, C, Container } from "../components/Prose";
import { BRAINSETS, type BrainsetRow } from "../lib/brainsets";
import { TYPES } from "../lib/colors";
import { LINKS } from "../lib/content";
import { Eyebrow, Headline } from "./Zooms";

// One lane per modality, drawn like the figures' lanes: a flat pastel fill
// for the data type, a firm outline, a bold mono name.
const MODALITIES: {
  name: BrainsetRow["modality"];
  label: string;
  type: keyof typeof TYPES;
  typeName: string;
}[] = [
  {
    name: "Spiking",
    label: "spiking",
    type: "irregular",
    typeName: "IrregularTimeSeries",
  },
  {
    name: "Calcium imaging",
    label: "calcium imaging",
    type: "regular",
    typeName: "RegularTimeSeries",
  },
  {
    name: "iEEG",
    label: "iEEG",
    type: "regular",
    typeName: "RegularTimeSeries",
  },
  { name: "EEG", label: "EEG", type: "regular", typeName: "RegularTimeSeries" },
];

function Lane({ name, label, type, typeName }: (typeof MODALITIES)[number]) {
  const rows = BRAINSETS.filter((b) => b.modality === name);
  const t = TYPES[type];
  return (
    <div
      className="grid grid-cols-[minmax(0,1fr)] gap-x-6 gap-y-2 rounded-[10px] border-[1.5px] border-ink px-4 py-3.5 sm:grid-cols-[190px_minmax(0,1fr)] sm:px-5"
      style={{ background: t.fill }}
    >
      <div>
        <div className="font-mono text-[14px] font-bold">{label}</div>
        <div className="font-mono text-[11.5px]" style={{ color: t.ink }}>
          {typeName}
        </div>
      </div>
      <ul className="grid grid-cols-[minmax(0,1fr)] gap-x-8 gap-y-1.5 md:grid-cols-2">
        {rows.map((b) => (
          <li key={b.id} className="flex min-w-0 items-baseline gap-2.5">
            <a
              href={b.source.href}
              className="quiet-link min-w-0 font-mono text-[11.5px] [overflow-wrap:anywhere] sm:text-[12.5px]"
              title={`${b.id}: ${b.source.label}`}
            >
              {b.id}
            </a>
            {b.benchmark && (
              <span className="shrink-0 text-[12.5px] text-mute">
                {b.benchmark}
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Datasets() {
  return (
    <section id="brainsets" className="scroll-mt-16 py-14 sm:py-20">
      <Container>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-x-12 gap-y-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,520px)] lg:items-end">
          <header>
            <Eyebrow>Brainsets</Eyebrow>
            <Headline>14 public datasets, one command away.</Headline>
            <p className="mt-4 max-w-[620px] text-[17px] leading-[1.6] text-[#2b2f36]">
              <C>brainsets prepare</C> downloads a public dataset and converts
              it to the TorchBrain format, inside an isolated environment built
              from pinned dependencies. Each one comes with a ready-to-use{" "}
              <C>Dataset</C> class.
            </p>
          </header>
          <div className="lg:pb-1">
            <div className="flex h-11 max-w-full items-center overflow-x-auto rounded-[10px] border-2 border-ink bg-[#f8f8f8] px-4 font-mono text-[13.5px] whitespace-nowrap">
              <span className="text-faint select-none">$&nbsp;</span>
              brainsets prepare perich_miller_population_2018
            </div>
            <p className="mt-3 text-[15.5px]">
              <A href={LINKS.pipelineGuide}>Read the brainsets guide</A>
            </p>
          </div>
        </div>
        <div className="mt-10 flex flex-col gap-2.5">
          {MODALITIES.map((m) => (
            <Lane key={m.name} {...m} />
          ))}
        </div>
      </Container>
    </section>
  );
}

export default Datasets;
