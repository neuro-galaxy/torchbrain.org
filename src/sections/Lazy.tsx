import { Eyebrow, Lead, More, Section } from "../components/Prose";
import LazyFigure from "../figures/LazyFigure";
import { LINKS } from "../lib/content";

/** Text beside its figure: the words and the four lines on the left. */
function Lazy() {
  return (
    <Section id="lazy-loading">
      <LazyFigure
        intro={
          <div>
            <Eyebrow>Lazy loading</Eyebrow>
            <h2 className="mt-3 text-[32px] leading-[1.06] font-semibold tracking-[-0.028em] text-balance sm:text-[40px]">
              Only what you touch is read from disk.
            </h2>
            <Lead className="mt-4 sm:text-[17px]">
              <p>
                Opening a recording loads no signals. Data is read from the file
                when your code asks for a field, and only for the window you
                asked for. You can train on datasets far bigger than your
                memory.
              </p>
            </Lead>
            <More href={LINKS.ioGuide} className="mt-4">
              Read about saving and loading data
            </More>
          </div>
        }
      />
      <p className="mt-3 text-[13.5px] text-mute lg:ml-[428px]">
        The four lines run in turn. Synthetic 20-second recording.
      </p>
    </Section>
  );
}

export default Lazy;
