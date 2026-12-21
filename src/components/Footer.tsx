import { LINKS, PAPER_URL } from "../lib/content";

function Footer() {
  const links = [
    { label: "Docs", href: LINKS.docs },
    { label: "GitHub", href: LINKS.github },
    { label: "Discord", href: LINKS.discord },
    { label: "PyPI", href: LINKS.pypi },
    ...(PAPER_URL ? [{ label: "Paper", href: PAPER_URL }] : []),
  ];
  return (
    <footer className="border-t border-rule px-5 py-8 sm:px-8">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-x-8 gap-y-4 text-[14px] text-mute">
        <span>
          <span className="font-mono font-semibold text-ink">torch_brain</span>{" "}
          by Neuro Galaxy · Apache-2.0
        </span>
        <span className="flex gap-6">
          {links.map((l) => (
            <a
              key={l.label}
              className="transition-colors hover:text-ink"
              href={l.href}
            >
              {l.label}
            </a>
          ))}
        </span>
      </div>
    </footer>
  );
}
export default Footer;
