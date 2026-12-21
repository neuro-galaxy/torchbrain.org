import { DiscordIcon, DocsIcon, GitHubIcon } from "../components/Icons";
import InstallCommand from "../components/InstallCommand";
import { Slide } from "../components/Section";
import { LINKS, PAPER_URL } from "../lib/content";

const secondary =
  "flex h-11 items-center gap-2 rounded-[8px] border-[1.5px] border-ink bg-white px-4 text-[15px] font-medium text-ink transition-colors hover:bg-box";

function JoinUs() {
  return (
    <Slide id="contribute">
      <div className="flex flex-col items-center text-center">
        <img className="h-24 tall:h-28" src="/images/torchbrain.svg" alt="" />
        <h2 className="mt-7 text-[32px] leading-tight font-semibold tracking-[-0.03em] text-ink md:text-[42px] tall:text-[50px]">
          Come build it with us.
        </h2>
        <p className="mt-4 max-w-xl text-[16px]/[1.65] text-pretty text-body tall:text-[17px]/[1.65]">
          We welcome any and all contributions! New datasets, modalities and
          benchmarks are invaluable for growing the NeuroAI community.
        </p>

        <div className="mt-9 flex flex-wrap justify-center gap-3">
          <a
            href={LINKS.discord}
            className="flex h-11 items-center gap-2 rounded-[8px] border-[1.5px] border-ink bg-accent px-4 text-[15px] font-semibold text-white transition-colors hover:bg-accent-deep"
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
          className="mt-6"
        />
      </div>
    </Slide>
  );
}

export default JoinUs;
