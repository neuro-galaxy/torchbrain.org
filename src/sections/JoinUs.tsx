import { DiscordIcon, DocsIcon, GitHubIcon } from "../components/Icons";
import InstallCommand from "../components/InstallCommand";
import { Slide } from "../components/Section";
import { LINKS, PAPER_URL } from "../lib/content";

const secondary =
  "flex items-center gap-2 rounded-md border border-white/[0.14] px-4 py-2.5 text-[15px] text-gray-200 transition hover:border-white/25 hover:text-white";

function JoinUs() {
  return (
    <Slide id="contribute">
      <div className="flex flex-col items-center text-center">
        <img className="h-20 tall:h-24" src="/images/torchbrain.svg" alt="" />
        <h2 className="mt-8 text-[32px] leading-tight font-semibold tracking-[-0.02em] text-white md:text-[40px] tall:text-[48px]">
          Come build it with us.
        </h2>
        <p className="mt-4 max-w-xl text-base text-pretty text-gray-300">
          We welcome any and all contributions! New datasets, modalities and
          benchmarks are invaluable for growing the NeuroAI community.
        </p>

        <div className="mt-9 flex flex-wrap justify-center gap-3">
          <a
            href={LINKS.discord}
            className="flex items-center gap-2 rounded-md bg-flame px-4 py-2.5 text-[15px] font-semibold text-ink transition hover:bg-orange-300"
          >
            <DiscordIcon /> Join our Discord community
          </a>
          <a href={LINKS.github} className={secondary}>
            <GitHubIcon /> GitHub
          </a>
          <a href={LINKS.docs} className={secondary}>
            <DocsIcon /> Docs
          </a>
          {PAPER_URL && (
            <a href={PAPER_URL} className={secondary}>
              Paper
            </a>
          )}
        </div>

        <InstallCommand
          command="pip install torch torch_brain"
          className="mt-8"
        />
      </div>
    </Slide>
  );
}

export default JoinUs;
