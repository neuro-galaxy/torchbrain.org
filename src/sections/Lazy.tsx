import {
  Eyebrow,
  Figure,
  Headline,
  Lead,
  More,
  Section,
} from "../components/Prose";
import LazyFigure from "../figures/LazyFigure";
import { LINKS } from "../lib/content";

function Lazy() {
  return (
    <Section id="lazy-loading">
      <header className="grid gap-x-14 gap-y-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div>
          <Eyebrow>Lazy loading</Eyebrow>
          <Headline>Only what you touch is read from disk.</Headline>
        </div>
        <div className="lg:pt-[36px]">
          <Lead className="max-w-[600px]">
            <p>
              Opening a recording loads no signals. Data is read from the file
              when your code asks for a field, and only for the window you asked
              for. You can train on datasets far bigger than your memory.
            </p>
          </Lead>
          <More href={LINKS.ioGuide} className="mt-4">
            Read about saving and loading data
          </More>
        </div>
      </header>

      <Figure
        className="mt-9 sm:mt-10"
        caption="The four lines run in turn. Synthetic 20-second recording."
      >
        <LazyFigure />
      </Figure>
    </Section>
  );
}

export default Lazy;
