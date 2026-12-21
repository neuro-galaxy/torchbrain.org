import CopyCommand from "../components/CopyCommand";
import { ArrowIcon } from "../components/Icons";
import { Container, Lead, Section } from "../components/Prose";
import { LINKS, PAPER_URL } from "../lib/content";

const JOIN_LINKS = [
  {
    label: "Join our Discord community",
    href: LINKS.discord,
    note: "Questions, ideas and new datasets.",
  },
  {
    label: "GitHub",
    href: LINKS.github,
    note: "Source, issues and releases. Apache-2.0.",
  },
  {
    label: "Docs",
    href: LINKS.docs,
    note: "Guides, tutorials and the API reference.",
  },
];

export function Join() {
  return (
    <Section id="join" className="sm:py-20">
      <div className="grid gap-12 lg:grid-cols-[minmax(0,6fr)_minmax(0,6fr)] lg:gap-14">
        <div>
          <h2 className="text-[32px] leading-[1.08] font-semibold tracking-[-0.03em] sm:text-[48px] sm:leading-[1.04]">
            Come build it with us.
          </h2>
          <Lead className="mt-5 max-w-[500px]">
            <p>
              We welcome any and all contributions! New datasets, modalities and
              benchmarks are invaluable for growing the NeuroAI community.
            </p>
          </Lead>
          <CopyCommand
            command="pip install torch torch_brain"
            className="mt-8"
          />
        </div>
        <ul className="drawn grid content-start gap-2 p-3 sm:p-4 lg:mt-2">
          {JOIN_LINKS.map((l, i) => (
            <li key={l.label}>
              <a
                href={l.href}
                className={`group flex items-center justify-between gap-4 rounded-[6px] border-[1.5px] border-ink px-4 py-3.5 transition-colors ${
                  i === 0
                    ? "bg-[#fff1ea] hover:bg-[#ffe6da]"
                    : "bg-white hover:bg-[#fff8f5]"
                }`}
              >
                <span>
                  <span className="block text-[17px] font-semibold">
                    {l.label}
                  </span>
                  <span className="mt-0.5 block text-[14px] text-mute">
                    {l.note}
                  </span>
                </span>
                <ArrowIcon className="size-4 shrink-0 text-ink transition-transform group-hover:translate-x-0.5" />
              </a>
            </li>
          ))}
        </ul>
      </div>
    </Section>
  );
}

const FOOTER_LINKS = [
  { label: "Docs", href: LINKS.docs },
  { label: "GitHub", href: LINKS.github },
  { label: "Discord", href: LINKS.discord },
  { label: "PyPI", href: "https://pypi.org/project/torch_brain/" },
  ...(PAPER_URL ? [{ label: "Paper", href: PAPER_URL }] : []),
];

export function Footer() {
  return (
    <footer className="border-t-[1.5px] border-ink py-8 text-[13.5px] text-mute">
      <Container className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <img
            src="/images/torchbrain.svg"
            alt=""
            className="size-5"
            width={20}
            height={20}
          />
          <span>
            <span className="font-mono font-bold text-ink">torch_brain</span> by
            Neuro Galaxy
          </span>
          <span className="text-faint">·</span>
          <span>Apache-2.0</span>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-1">
          {FOOTER_LINKS.map((l) => (
            <a
              key={l.label}
              href={l.href}
              className="transition-colors hover:text-ink"
            >
              {l.label}
            </a>
          ))}
        </nav>
      </Container>
    </footer>
  );
}
