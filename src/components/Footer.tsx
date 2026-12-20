import { LINKS } from "../lib/content";

function Footer() {
  return (
    <footer className="border-t border-hair">
      <div className="flex max-w-[1440px] flex-col gap-4 px-5 py-8 text-[13px] text-ink3 sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-10 xl:px-14">
        <div className="flex items-center gap-2.5">
          <img src="/images/torchbrain.svg" alt="" className="size-5" />
          <span>
            <span className="font-mono text-ink2">torch_brain</span> by Neuro
            Galaxy · Apache-2.0
          </span>
        </div>
        <div className="flex gap-6">
          <a className="hover:text-ink" href={LINKS.docs}>
            Docs
          </a>
          <a className="hover:text-ink" href={LINKS.github}>
            GitHub
          </a>
          <a className="hover:text-ink" href={LINKS.discord}>
            Discord
          </a>
          <a
            className="hover:text-ink"
            href="https://pypi.org/project/torch-brain/"
          >
            PyPI
          </a>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
