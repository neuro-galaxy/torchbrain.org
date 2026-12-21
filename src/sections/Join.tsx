import CopyCommand from "../components/CopyCommand";
import { ArrowIcon } from "../components/Icons";
import { Container } from "../components/Prose";
import { LINKS, PAPER_URL } from "../lib/content";

const ACTIONS = [
  { label: "Join our Discord community", href: LINKS.discord },
  { label: "GitHub", href: LINKS.github },
  { label: "Docs", href: LINKS.docs },
];

export function Join() {
  return (
    <section id="join" className="scroll-mt-16 border-t border-rule py-14 sm:py-16">
      <Container>
        <div className="grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,460px)]">
          <div>
            <h2 className="text-[30px] leading-[1.12] font-semibold tracking-[-0.025em] sm:text-[40px]">
              Come build it with us.
            </h2>
            <p className="mt-4 max-w-[560px] text-[16px] leading-[1.6] text-[#2b2f36] sm:text-[17px]">
              We welcome any and all contributions! New datasets, modalities and
              benchmarks are invaluable for growing the NeuroAI community.
            </p>
            <CopyCommand command="pip install torch torch_brain" className="mt-7" />
          </div>
          <ul className="border-t border-ink lg:mt-2">
            {ACTIONS.map((a) => (
              <li key={a.label} className="border-b border-rule">
                <a
                  href={a.href}
                  className="group flex items-center justify-between gap-4 py-4 text-[16px] font-medium"
                >
                  {a.label}
                  <ArrowIcon className="size-4 shrink-0 text-faint transition-[color,transform] group-hover:translate-x-0.5 group-hover:text-accent" />
                </a>
              </li>
            ))}
          </ul>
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
    <footer className="border-t border-rule py-8 text-[13.5px] text-mute">
      <Container className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <img src="/images/torchbrain.svg" alt="" className="size-5" width={20} height={20} />
          <span>
            <span className="font-mono font-bold text-ink">torch_brain</span> by
            Neuro Galaxy
          </span>
          <span aria-hidden>·</span>
          <span>Apache-2.0</span>
        </div>
        <nav aria-label="Footer" className="flex gap-5">
          {FOOT_LINKS.map((l) => (
            <a key={l.label} href={l.href} className="transition-colors hover:text-ink">
              {l.label}
            </a>
          ))}
        </nav>
      </Container>
    </footer>
  );
}
