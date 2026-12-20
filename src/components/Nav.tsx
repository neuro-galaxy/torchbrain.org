import { LINKS, PAPER_URL } from "../lib/content";
import { GitHubIcon } from "./Icons";

/** Slim sticky bar: wordmark on the left, three links on the right. */
function Nav() {
  return (
    <header className="fixed inset-x-0 top-0 z-50 h-12 border-b border-hair bg-bg lg:h-[52px]">
      <nav
        aria-label="Main"
        className="flex h-full items-center justify-between px-4 sm:px-6 lg:px-10 xl:px-14"
      >
        <a href="#top" className="flex items-center gap-2.5">
          <img
            src="/images/torchbrain.svg"
            alt=""
            className="size-6 lg:size-7"
          />
          <span className="font-mono text-[14px] font-medium text-ink">
            torch_brain
          </span>
        </a>
        <div className="flex items-center gap-5 text-[14px] text-ink2 sm:gap-7">
          {PAPER_URL && (
            <a className="transition-colors hover:text-ink" href={PAPER_URL}>
              Paper
            </a>
          )}
          <a className="transition-colors hover:text-ink" href={LINKS.docs}>
            Docs
          </a>
          <a
            className="flex items-center gap-2 transition-colors hover:text-ink"
            href={LINKS.github}
          >
            <GitHubIcon />
            <span className="hidden sm:inline">GitHub</span>
          </a>
        </div>
      </nav>
    </header>
  );
}

export default Nav;
