import { BTN, Button } from "../components/Button";
import CopyCommand from "../components/CopyCommand";
import { ArrowIcon } from "../components/Icons";
import { Container } from "../components/Prose";
import { LINKS, PAPER_URL } from "../lib/content";

export function Join() {
  return (
    <section id="join" className="scroll-mt-16 py-10 sm:py-12">
      <Container>
        <h2 className="text-[34px] leading-[1.05] font-semibold tracking-[-0.03em] sm:text-[56px]">
          Come build it with us.
        </h2>
        <p className="mt-5 max-w-[620px] text-[17px] leading-[1.6] text-[#2b2f36] sm:text-[19px]">
          We welcome any and all contributions! New datasets, modalities and
          benchmarks are invaluable for growing the NeuroAI community.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <a
            href={LINKS.discord}
            className={`${BTN} gap-2 bg-[#fdf3d3] hover:bg-[#fbeab4]`}
          >
            Join our Discord community
            <ArrowIcon className="size-4" />
          </a>
          <Button href={LINKS.github}>GitHub</Button>
          <Button href={LINKS.docs}>Docs</Button>
          <CopyCommand command="pip install torch torch_brain" />
        </div>
      </Container>
    </section>
  );
}

const FOOT_LINKS = [
  { label: "Docs", href: LINKS.docs },
  { label: "GitHub", href: LINKS.github },
  { label: "Discord", href: LINKS.discord },
  { label: "PyPI", href: LINKS.pypi },
  ...(PAPER_URL ? [{ label: "Paper", href: PAPER_URL }] : []),
];

export function Footer() {
  return (
    <footer className="border-t-2 border-ink py-8 text-[13.5px] text-mute">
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
          <span aria-hidden>·</span>
          <span>Apache-2.0</span>
        </div>
        <nav aria-label="Footer" className="flex gap-5">
          {FOOT_LINKS.map((l) => (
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
