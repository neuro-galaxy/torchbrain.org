import { useEffect, useState } from "react";
import { LINKS, PAPER_URL } from "../lib/content";
import { DiscordIcon, DocsIcon, GitHubIcon } from "./Icons";

const SECTIONS = [
  { id: "data", label: "Data" },
  { id: "samplers", label: "Training" },
  { id: "brainsets", label: "Brainsets" },
  { id: "research", label: "Research" },
  { id: "contribute", label: "Contribute" },
];

/** A slim navigation bar that slides in once the hero is scrolled past. */
function NavBar() {
  const [shown, setShown] = useState(false);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      setShown(window.scrollY > window.innerHeight * 0.75);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <nav
      aria-label="Page sections"
      className={`fixed inset-x-0 top-0 z-50 border-b border-rule bg-white/90 backdrop-blur-md transition-[translate,opacity] duration-300 ${
        shown
          ? "translate-y-0 opacity-100"
          : "pointer-events-none -translate-y-full opacity-0"
      }`}
    >
      <div className="px-4 sm:px-8">
        <div className="mx-auto flex h-13 max-w-[1200px] items-center justify-between gap-4">
          <a
            href="#top"
            className="flex shrink-0 items-center gap-2"
            aria-label="Back to top"
            tabIndex={shown ? 0 : -1}
          >
            <img className="h-7" src="/images/torchbrain.svg" alt="" />
            <span className="font-mono text-[15px] font-bold tracking-[-0.01em]">
              torch_brain
            </span>
          </a>

          <div className="hidden items-center gap-7 text-[14px] text-mute md:flex">
            {SECTIONS.map((s) => (
              <a
                key={s.id}
                href={`#${s.id}`}
                className="transition hover:text-ink"
                tabIndex={shown ? 0 : -1}
              >
                {s.label}
              </a>
            ))}
          </div>

          <div className="flex items-center gap-3.5 text-mute sm:gap-5">
            {PAPER_URL && (
              <a
                href={PAPER_URL}
                className="hidden text-sm transition hover:text-ink sm:inline"
                tabIndex={shown ? 0 : -1}
              >
                Paper
              </a>
            )}
            <a
              href={LINKS.docs}
              className="flex items-center gap-2 text-sm transition hover:text-ink"
              tabIndex={shown ? 0 : -1}
            >
              <DocsIcon className="size-4 max-sm:hidden" />
              <span>Docs</span>
            </a>
            <a
              href={LINKS.github}
              className="flex items-center gap-2 text-sm transition hover:text-ink"
              tabIndex={shown ? 0 : -1}
            >
              <GitHubIcon className="size-4 max-sm:hidden" />
              <span>GitHub</span>
            </a>
            <a
              href={LINKS.discord}
              className="flex items-center gap-2 text-sm transition hover:text-ink"
              tabIndex={shown ? 0 : -1}
            >
              <DiscordIcon className="size-4 max-sm:hidden" />
              <span>Discord</span>
            </a>
          </div>
        </div>
      </div>
    </nav>
  );
}

export default NavBar;
