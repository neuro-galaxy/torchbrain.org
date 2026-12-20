import { LINKS, PAPER_URL } from "../lib/content";
import { Container } from "./Prose";

const ITEMS = [
  { label: "Docs", href: LINKS.docs },
  { label: "GitHub", href: LINKS.github },
  // On phones, make room for "Paper" once it exists.
  {
    label: "Discord",
    href: LINKS.discord,
    className: PAPER_URL ? "hidden sm:inline" : "",
  },
  ...(PAPER_URL ? [{ label: "Paper", href: PAPER_URL }] : []),
];

/** A slim, sticky header: logo and wordmark, then a few links. */
function Nav() {
  return (
    <header className="sticky top-0 z-40 border-b border-rule bg-white/95 backdrop-blur-sm supports-[backdrop-filter]:bg-white/85">
      <Container className="flex h-14 items-center justify-between gap-4">
        <a
          href="#top"
          className="flex shrink-0 items-center gap-2.5"
          aria-label="TorchBrain, back to top"
        >
          <img
            src="/images/torchbrain.svg"
            alt=""
            className="size-7"
            width={28}
            height={28}
          />
          <span className="font-mono text-[15px] font-bold tracking-[-0.01em]">
            torch_brain
          </span>
        </a>
        <nav
          aria-label="External links"
          className="flex items-center gap-4 text-[14px] text-mute sm:gap-7"
        >
          {ITEMS.map((item) => (
            <a
              key={item.label}
              href={item.href}
              className={`transition-colors hover:text-ink ${"className" in item ? item.className : ""}`}
            >
              {item.label}
            </a>
          ))}
        </nav>
      </Container>
    </header>
  );
}

export default Nav;
