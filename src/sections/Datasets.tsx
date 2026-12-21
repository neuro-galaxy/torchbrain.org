import { A, C, Container } from "../components/Prose";
import { BRAINSETS, type BrainsetRow } from "../lib/brainsets";
import { TYPES } from "../lib/colors";
import { LINKS } from "../lib/content";

const MODALITIES: {
  name: BrainsetRow["modality"];
  type: keyof typeof TYPES;
}[] = [
  { name: "Spiking", type: "irregular" },
  { name: "Calcium imaging", type: "regular" },
  { name: "iEEG", type: "regular" },
  { name: "EEG", type: "regular" },
];

function Group({ name, type }: (typeof MODALITIES)[number]) {
  const rows = BRAINSETS.filter((b) => b.modality === name);
  return (
    <div className="min-w-0">
      <h3 className="flex items-center gap-2 border-b border-ink pb-2 text-[14px] font-semibold">
        <span
          aria-hidden
          className="inline-block size-2.5 shrink-0 rounded-[2px] border border-ink"
          style={{ background: TYPES[type].fill }}
        />
        {name}
      </h3>
      <ul>
        {rows.map((b) => (
          <li
            key={b.id}
            className="flex items-baseline justify-between gap-3 border-b border-rule py-[7px]"
          >
            <a
              href={b.source.href}
              className="quiet-link min-w-0 truncate font-mono text-[12.5px]"
              title={`${b.id} (${b.source.label})`}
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
    <section id="brainsets" className="scroll-mt-16 border-t border-rule py-12 sm:py-14">
      <Container>
        <div className="grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
          <header>
            <p className="text-[14px] font-medium text-mute">Brainsets</p>
            <h2 className="mt-1.5 text-[26px] leading-[1.18] font-semibold tracking-[-0.02em] text-balance sm:text-[30px]">
              14 public datasets, one command away.
            </h2>
            <p className="mt-3 text-[16px] leading-[1.6] text-[#2b2f36]">
              <C>brainsets prepare</C> downloads a public dataset and converts
              it to the TorchBrain format, inside an isolated environment built
              from pinned dependencies. Each one comes with a ready-to-use{" "}
              <C>Dataset</C> class.
            </p>
            <div className="mt-5 inline-flex max-w-full items-center overflow-x-auto rounded-md border border-rule bg-wash px-4 py-2.5 font-mono text-[13px]">
              <span className="text-faint select-none">$&nbsp;</span>
              brainsets&nbsp;prepare&nbsp;
              <span className="text-mute">perich_miller_population_2018</span>
            </div>
            <p className="mt-4 text-[15px]">
              <A href={LINKS.pipelineGuide}>Read the brainsets guide</A>
            </p>
          </header>
          <div className="grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:pt-2">
            <Group {...MODALITIES[0]} />
            <div className="flex flex-col gap-8">
              {MODALITIES.slice(1).map((m) => (
                <Group key={m.name} {...m} />
              ))}
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}

export default Datasets;
