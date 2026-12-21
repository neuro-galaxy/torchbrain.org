import { C, Eyebrow, Headline, Lead, More, Section } from "../components/Prose";
import { BRAINSETS, type BrainsetRow } from "../lib/brainsets";
import { TYPES } from "../lib/colors";
import { LINKS } from "../lib/content";

type Modality = BrainsetRow["modality"];

// Each modality is a lane, colored by the data type its signals load as.
const LANES: { modality: Modality; type: keyof typeof TYPES; cls: string }[] = [
  { modality: "Spiking", type: "irregular", cls: "IrregularTimeSeries" },
  { modality: "Calcium imaging", type: "regular", cls: "RegularTimeSeries" },
  { modality: "iEEG", type: "regular", cls: "RegularTimeSeries" },
  { modality: "EEG", type: "regular", cls: "RegularTimeSeries" },
];

function Lane({ modality, type, cls }: (typeof LANES)[number]) {
  const rows = BRAINSETS.filter((b) => b.modality === modality);
  const t = TYPES[type];
  return (
    <div
      className="flex flex-col rounded-[8px] border-[1.5px] border-ink p-3 sm:p-3.5"
      style={{ background: t.fill }}
    >
      <div className="flex items-baseline justify-between gap-3 px-1">
        <span className="text-[15px] font-semibold">
          {modality}
          <span
            className="ml-2 font-mono text-[11.5px] font-normal"
            style={{ color: t.ink }}
          >
            {cls}
          </span>
        </span>
        <span className="text-[13px] tnum" style={{ color: t.ink }}>
          {rows.length}
        </span>
      </div>
      <ul className="mt-2.5 flex flex-1 flex-col justify-between gap-1.5">
        {rows.map((b) => (
          <li
            key={b.id}
            className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 rounded-[5px] border border-ink/80 bg-white/80 px-3 py-[6px]"
          >
            <span className="min-w-0 font-mono text-[12.5px] break-all sm:text-[13px]">
              {b.id}
              {b.benchmark && (
                <span
                  className="ml-2 font-sans text-[12.5px] font-semibold"
                  style={{ color: t.ink }}
                >
                  {b.benchmark}
                </span>
              )}
            </span>
            <a
              href={b.source.href}
              className="shrink-0 text-[13px] text-mute transition-colors hover:text-accent"
            >
              {b.source.label}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Datasets() {
  return (
    <Section id="brainsets">
      <header className="grid gap-x-14 gap-y-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div>
          <Eyebrow>Brainsets</Eyebrow>
          <Headline>14 public datasets, one command away.</Headline>
        </div>
        <div className="lg:pt-[36px]">
          <Lead className="max-w-[600px]">
            <p>
              <C>brainsets prepare</C> downloads a public dataset and converts
              it to the TorchBrain format, inside an isolated environment built
              from pinned dependencies. Each one comes with a ready-to-use{" "}
              <C>Dataset</C> class.
            </p>
          </Lead>
        </div>
      </header>

      <div className="drawn mt-10 p-3 sm:mt-12 sm:p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 px-1 pt-1 pb-3.5 sm:px-2">
          <span className="font-mono text-[15px] sm:text-[16px]">
            <span className="text-faint select-none">$ </span>
            <span className="font-bold">brainsets prepare</span>{" "}
            <span className="text-mute">&lt;brainset_id&gt;</span>
          </span>
          <More href={LINKS.pipelineGuide}>Read the brainsets guide</More>
        </div>
        <div className="grid gap-3 lg:grid-cols-2">
          <Lane {...LANES[0]} />
          <div className="grid gap-3 lg:grid-rows-[auto_auto_1fr]">
            {LANES.slice(1).map((l) => (
              <Lane key={l.modality} {...l} />
            ))}
          </div>
        </div>
      </div>
    </Section>
  );
}

export default Datasets;
