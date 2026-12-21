import CopyCommand from "../components/CopyCommand";
import { Container, Lead, Section } from "../components/Prose";
import { LINKS, PAPER_URL } from "../lib/content";

export function Join() {
  return (
    <Section id="join">
      <h2 className="text-[32px] leading-[1.08] font-semibold tracking-[-0.03em] sm:text-[48px] sm:leading-[1.04]">
        Come build it with us.
      </h2>
      <Lead className="mt-5 max-w-[560px]">
        <p>
          We welcome any and all contributions! New datasets, modalities and
          benchmarks are invaluable for growing the NeuroAI community.
        </p>
      </Lead>
      <div className="mt-8 flex flex-wrap items-center gap-2.5">
        <a href={LINKS.discord} className="btn btn-primary">
          Join our Discord community
        </a>
        <a href={LINKS.github} className="btn">
          GitHub
        </a>
        <a href={LINKS.docs} className="btn">
          Docs
        </a>
        <CopyCommand
          command="pip install torch torch_brain"
          className="sm:ml-2"
        />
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
