import InstallCommand from "../components/InstallCommand";
import { Reveal } from "../components/Section";
import { LINKS, PAPER_URL } from "../lib/content";

function JoinUs() {
  return (
    <section
      id="contribute"
      data-snap
      className="relative scroll-mt-14 overflow-hidden px-4 pt-24 pb-16 sm:px-6 sm:pt-32"
    >
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(55% 45% at 50% 30%, rgba(251,146,60,0.13), rgba(239,68,68,0.04) 45%, transparent 75%)",
        }}
        aria-hidden
      />
      <Reveal className="relative mx-auto flex max-w-3xl flex-col items-center text-center">
        <img
          className="custom-logo-glow h-24 sm:h-28"
          src="/images/torchbrain.svg"
          alt=""
        />
        <h2 className="mt-8 text-3xl font-bold tracking-tight sm:text-5xl">
          Come build it with us.
        </h2>
        <p className="mt-5 max-w-2xl text-lg text-pretty text-gray-300">
          We welcome any and all contributions! New datasets, modalities and
          benchmarks are invaluable for growing the NeuroAI community.
        </p>

        <div className="mt-9 flex flex-wrap justify-center gap-3">
          <a
            href={LINKS.discord}
            className="flex items-center gap-2 rounded-lg bg-[linear-gradient(135deg,#f97316,#ef4444)] px-5 py-3 font-semibold text-white shadow-[0_10px_30px_-10px_rgba(249,115,22,0.7)] transition hover:brightness-110"
          >
            <i className="fa-brands fa-discord" aria-hidden></i> Join our
            Discord community
          </a>
          <a
            href={LINKS.github}
            className="flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-5 py-3 font-medium transition hover:bg-white/10"
          >
            <i className="fa-brands fa-github" aria-hidden></i> GitHub
          </a>
          <a
            href={LINKS.docs}
            className="flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-5 py-3 font-medium transition hover:bg-white/10"
          >
            <i className="fa-solid fa-book" aria-hidden></i> Docs
          </a>
          {PAPER_URL && (
            <a
              href={PAPER_URL}
              className="flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-5 py-3 font-medium transition hover:bg-white/10"
            >
              <i className="fa-solid fa-file-lines" aria-hidden></i> Paper
            </a>
          )}
        </div>

        <div className="mt-10 flex justify-center">
          <InstallCommand command="pip install torch torch_brain" />
        </div>
      </Reveal>
    </section>
  );
}

export default JoinUs;
