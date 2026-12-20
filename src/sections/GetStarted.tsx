import { useState } from "react";
import CopyCommand from "../components/CopyCommand";
import { ArrowIcon, CheckIcon, CopyIcon } from "../components/Icons";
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

// Authors in the paper's order (main.tex). Journal fields are left out until
// the paper is published.
const AUTHORS = [
  "Arora, Vinam",
  "Andre, Alexandre",
  "Sobral, Milo",
  "Gillon, Colleen J.",
  "Lachi, Divyansha",
  "Mahato, Shivashriganesh",
  "Richards, Blake A.",
  "Dyer, Eva L.",
  "Azabou, Mehdi",
];

function bibtex(url: string) {
  // Three authors per line, aligned under the first.
  const lines: string[] = [];
  for (let i = 0; i < AUTHORS.length; i += 3) {
    lines.push(AUTHORS.slice(i, i + 3).join(" and "));
  }
  return `@misc{arora2026torchbrain,
  title  = {TorchBrain: Deep learning on heterogeneous neural datasets
            with PyTorch},
  author = {${lines.join(" and\n            ")}},
  year   = {2026},
  url    = {${url}},
}`;
}

/** The BibTeX entry, shown only once the paper is out. */
function Cite({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  const entry = bibtex(url);
  const copy = () => {
    navigator.clipboard?.writeText(entry).then(
      () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      },
      () => {},
    );
  };
  return (
    <div className="mt-10 max-w-[680px]">
      <div className="flex items-baseline justify-between gap-4">
        <h3 className="text-[15px] font-semibold">Cite</h3>
        <button
          type="button"
          onClick={copy}
          className="flex cursor-pointer items-center gap-1.5 text-[13px] text-mute transition-colors hover:text-ink"
        >
          {copied ? (
            <CheckIcon className="size-3.5" />
          ) : (
            <CopyIcon className="size-3.5" />
          )}
          {copied ? "Copied" : "Copy BibTeX"}
        </button>
      </div>
      <p className="mt-2 text-[15px] leading-[1.6] text-[#2b2f36]">
        If you use TorchBrain in your research, please cite the{" "}
        <a className="prose-link" href={url}>
          paper
        </a>
        .
      </p>
      <pre className="code-scroll mt-3 overflow-x-auto rounded-md border border-rule bg-wash px-4 py-3 font-mono text-[11px] leading-[1.65] whitespace-pre-wrap [overflow-wrap:break-word] sm:text-[12px] sm:whitespace-pre">
        {entry}
      </pre>
    </div>
  );
}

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
          {PAPER_URL && <Cite url={PAPER_URL} />}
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
