import CopyCommand from "../components/CopyCommand";
import { ArrowIcon } from "../components/Icons";
import { Container, Section, SectionHead } from "../components/Prose";
import { LINKS, PAPER_URL } from "../lib/content";

const LINKS_LIST = [
  {
    label: "Documentation",
    href: LINKS.docs,
    note: "Guides, tutorials and the API reference.",
  },
  {
    label: "GitHub",
    href: LINKS.github,
    note: "Source, issues and releases. Apache-2.0.",
  },
  {
    label: "Discord",
    href: LINKS.discord,
    note: "Questions, ideas and new datasets.",
  },
];

export function GetStarted() {
  return (
    <Section id="get-started">
      <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,460px)] lg:gap-16">
        <div>
          <SectionHead
            label="Get started"
            title="Install TorchBrain from PyPI."
          >
            <p>
              TorchBrain needs Python 3.10 or newer and PyTorch. The latest
              release is v0.2.3.
            </p>
          </SectionHead>
          <CopyCommand
            command="pip install torch torch_brain"
            className="mt-6"
          />
          {PAPER_URL && (
            <div className="mt-10 max-w-[680px]">
              <h3 className="text-[15px] font-semibold">Cite</h3>
              <p className="mt-2 text-[15px] leading-[1.6] text-[#2b2f36]">
                If you use TorchBrain in your research, please cite the{" "}
                <a className="prose-link" href={PAPER_URL}>
                  paper
                </a>
                .
              </p>
            </div>
          )}
        </div>
        <ul className="border-t border-ink lg:mt-7">
          {LINKS_LIST.map((l) => (
            <li key={l.label} className="border-b border-rule">
              <a
                href={l.href}
                className="group flex items-baseline justify-between gap-4 py-4"
              >
                <span>
                  <span className="block text-[16px] font-semibold">
                    {l.label}
                  </span>
                  <span className="mt-0.5 block text-[14px] text-mute">
                    {l.note}
                  </span>
                </span>
                <ArrowIcon className="size-4 shrink-0 self-center text-faint transition-[color,transform] group-hover:translate-x-0.5 group-hover:text-flame" />
              </a>
            </li>
          ))}
        </ul>
      </div>
    </Section>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-rule py-10 text-[13.5px] leading-[1.6] text-mute">
      <Container className="flex flex-col gap-4 sm:flex-row sm:items-baseline sm:gap-10">
        <div className="flex shrink-0 items-center gap-2.5 self-start">
          <img
            src="/images/torchbrain.svg"
            alt=""
            className="size-6"
            width={24}
            height={24}
          />
          <span className="font-mono text-[14px] font-bold text-ink">
            torch_brain
          </span>
        </div>
        <div>
          <p>
            Developed by researchers at the University of Pennsylvania, Mila,
            McGill University and CIFAR.
          </p>
          <p>Open source under the Apache-2.0 license.</p>
        </div>
      </Container>
    </footer>
  );
}
