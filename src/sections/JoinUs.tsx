import Footer from "../components/Footer";
import InstallCommand from "../components/InstallCommand";
import { Reveal } from "../components/Section";
import { LINKS, PAPER_URL } from "../lib/content";
import { useGrowingVisual } from "../lib/hooks";

// The logo's base size (fits the smallest screens) on [mobile, desktop], and
// how much it may grow into spare height on taller screens.
const LOGO: [number, number] = [80, 112];
const MAX_SCALE: [number, number] = [2, 1.5];
const isMobile = (width: number) => width > 0 && width < 640;

/** A soft glow behind the logo and headline. */
const GLOW =
  "radial-gradient(60% 40% at 50% 32%, rgba(251,146,60,0.13), rgba(239,68,68,0.04) 45%, transparent 75%)";

const SECONDARY = [
  { label: "GitHub", icon: "fa-brands fa-github", href: LINKS.github },
  { label: "Docs", icon: "fa-solid fa-book", href: LINKS.docs },
  ...(PAPER_URL
    ? [{ label: "Paper", icon: "fa-solid fa-file-lines", href: PAPER_URL }]
    : []),
];

/**
 * The closing screen: the logo, a call to contribute, links and the install
 * command, with the page footer pinned to its bottom.
 */
function JoinUs() {
  const { outerRef, outerStyle, visualRef, size } = useGrowingVisual<
    HTMLDivElement,
    HTMLDivElement
  >((w) => LOGO[isMobile(w) ? 0 : 1] * MAX_SCALE[isMobile(w) ? 0 : 1]);
  const base = LOGO[isMobile(size.width) ? 0 : 1];

  return (
    <section
      id="contribute"
      className="relative flex min-h-[calc(100svh-3.5rem)] snap-start scroll-mt-14 flex-col overflow-hidden px-4 pt-6 sm:px-6 sm:pt-8"
      style={{ background: GLOW }}
    >
      <Reveal className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center gap-[clamp(1.25rem,calc(6svh-1rem),3.5rem)] text-center">
        {/* The logo grows into spare height on tall screens. */}
        <div
          ref={outerRef}
          className="flex w-full grow flex-col"
          style={outerStyle}
        >
          <div
            ref={visualRef}
            className="relative grow"
            style={{ minHeight: base }}
          >
            <img
              className="custom-logo-glow absolute inset-y-0 left-1/2 h-full -translate-x-1/2"
              src="/images/torchbrain.svg"
              alt=""
            />
          </div>
        </div>

        <div className="flex flex-col items-center gap-3 sm:gap-4">
          <h2 className="text-3xl/tight font-bold tracking-tight text-balance sm:text-5xl/tight">
            Come build it with us.
          </h2>
          <p className="max-w-2xl text-base text-pretty text-gray-300 sm:text-lg/7">
            We welcome any and all contributions! New datasets, modalities and
            benchmarks are invaluable for growing the NeuroAI community.
          </p>
        </div>

        {/* Mobile: a full-width Discord button over a row of the others. */}
        <div className="flex w-full max-w-sm flex-col gap-3 sm:w-auto sm:max-w-none sm:flex-row">
          <a
            href={LINKS.discord}
            className="flex items-center justify-center gap-2 rounded-lg border border-transparent bg-origin-border bg-[linear-gradient(135deg,#f97316,#ef4444)] px-5 py-3 font-semibold text-white shadow-[0_10px_30px_-10px_rgba(249,115,22,0.7)] transition hover:brightness-110"
          >
            <i className="fa-brands fa-discord" aria-hidden></i> Join our
            Discord community
          </a>
          <div className="grid auto-cols-fr grid-flow-col gap-3 sm:flex">
            {SECONDARY.map((link) => (
              <a
                key={link.label}
                href={link.href}
                className="flex items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/5 px-4 py-3 font-medium transition hover:bg-white/10 sm:px-5"
              >
                <i className={link.icon} aria-hidden></i> {link.label}
              </a>
            ))}
          </div>
        </div>

        <InstallCommand
          command="pip install torch torch_brain"
          className="w-full max-w-sm justify-center py-3.5 sm:w-auto sm:max-w-none md:py-3"
        />
      </Reveal>

      <Footer />
    </section>
  );
}

export default JoinUs;
