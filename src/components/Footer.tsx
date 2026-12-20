import { LINKS } from "../lib/content";

function Footer() {
  return (
    <footer className="border-t border-white/[0.06] px-4 py-8 sm:px-8">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 text-sm text-gray-500">
        <span>© Neuro Galaxy · Apache-2.0</span>
        <span className="flex gap-6">
          <a className="transition hover:text-white" href={LINKS.github}>
            GitHub
          </a>
          <a className="transition hover:text-white" href={LINKS.docs}>
            Docs
          </a>
          <a className="transition hover:text-white" href={LINKS.discord}>
            Discord
          </a>
        </span>
      </div>
    </footer>
  );
}
export default Footer;
