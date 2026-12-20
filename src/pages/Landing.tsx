import { useMemo, useState, type ReactNode } from "react";
import {
  BRAINSET_GROUPS,
  LINKS,
  NUM_BRAINSETS,
  PAPERS,
  PAPER_URL,
} from "../lib/content";
import { FullScript, ScriptExcerpt } from "../script/CodeLines";
import { isLit, rangesLabel, SHELL, type StationLines } from "../script/script";
import { useScriptSync, type Lighting } from "../script/useScriptSync";
import { useStationSnap } from "../script/useStationSnap";
import { BatchFig } from "../visuals/BatchFig";
import { HeroFig } from "../visuals/HeroFig";
import { LoopFig } from "../visuals/LoopFig";
import { PrepareFig } from "../visuals/PrepareFig";
import { RecordingFig } from "../visuals/RecordingFig";
import { SamplerFig } from "../visuals/SamplerFig";
import { SliceFig } from "../visuals/SliceFig";
import { WallFig } from "../visuals/WallFig";
import "./Landing.css";

const NAV_H = 52;

interface Station {
  id: string;
  lines: StationLines;
  title: ReactNode;
  body: ReactNode;
  figure?: ReactNode;
  after?: ReactNode;
  figureFirst?: boolean; // a figure-led station, to vary the rhythm
}

const C = ({ children }: { children: ReactNode }) => <code>{children}</code>;

const STATIONS: Station[] = [
  {
    id: "prepare",
    lines: { shell: true, py: [] },
    title: "Get the library and a public dataset.",
    body: (
      <>
        <C>brainsets prepare</C> downloads a public dataset and converts each
        session into one HDF5 file, inside a temporary environment built with uv
        from the pipeline's pinned dependencies. Run it once per dataset; 14
        ship today, spanning spiking, calcium imaging, EEG and iEEG.
      </>
    ),
    figure: <PrepareFig />,
  },
  {
    id: "recording",
    lines: { py: [[13, 13]] },
    title: (
      <>
        A dataset is a set of recordings, each one a <C>Data</C> object indexed
        by time.
      </>
    ),
    body: (
      <>
        <C>PerichMillerPopulation2018(root)</C> opens 111 recordings, one HDF5
        file each. Spikes are an <C>IrregularTimeSeries</C>, LFP and cursor
        velocity are <C>RegularTimeSeries</C> with their own rates, trials an{" "}
        <C>Interval</C>, the units table an <C>ArrayDict</C>.
      </>
    ),
    figure: <RecordingFig />,
    after: (
      <p className="caption">
        Synthetic data, played back at half speed. The same recording is used in
        every figure below.
      </p>
    ),
  },
  {
    id: "transform",
    lines: { py: [[18, 22]] },
    title: "Only what you touch is read from disk.",
    body: (
      <>
        <C>transform</C> gets <C>data</C> already cut to one window by{" "}
        <C>data.slice(start, end)</C>, with timestamps relative to the window
        start. Nothing is loaded until a field is accessed, and then only inside
        the window.
      </>
    ),
    figure: <SliceFig />,
  },
  {
    id: "nested",
    lines: {
      py: [
        [12, 16],
        [24, 24],
      ],
    },
    title: "Train across datasets as if they were one.",
    body: (
      <>
        <C>NestedDataset</C> puts the three datasets behind one <C>Dataset</C>.
        Recording ids become <C>"&lt;dataset_name&gt;/&lt;recording_id&gt;"</C>,
        and the same transform, sampler and loader now cover 168 recordings from
        three labs.
      </>
    ),
    figure: <WallFig />,
    after: (
      <p className="caption">
        Session counts are from the library's dataset docs; recording lengths
        and spike texture are illustrative.
      </p>
    ),
  },
  {
    id: "sampler",
    lines: { py: [[25, 29]] },
    title: "Pick training windows on the fly.",
    body: (
      <>
        A <C>Dataset</C> is indexed by{" "}
        <C>DatasetIndex(recording_id, start, end)</C>, not by an integer. The
        sampler tiles each recording's train intervals with one-second windows
        from a random offset, in shuffled order. A new window length is an
        argument, not a new preprocessing run.
      </>
    ),
    figure: <SamplerFig />,
    after: (
      <p className="caption">
        <C>SequentialFixedWindowSampler</C> (for evaluation) and{" "}
        <C>TrialSampler</C> (one sample per trial) are a one-line swap. The ids
        are real session ids; the signals and splits drawn under them are
        synthetic.
      </p>
    ),
  },
  {
    id: "batch",
    lines: { py: [[30, 31]] },
    title: "Uneven samples become one batch.",
    body: (
      <>
        Every window holds a different number of spikes. <C>collate</C> finds
        the <C>pad(...)</C> wrappers from the transform and pads each array to
        the longest in the batch. Wrap with <C>chain(...)</C> instead to
        concatenate along the first dimension.
      </>
    ),
    figure: <BatchFig />,
    figureFirst: true,
  },
  {
    id: "pytorch",
    lines: { py: [[33, 35]] },
    title: "From here on, it's just PyTorch.",
    body: (
      <>
        The loader is a standard <C>torch.utils.data.DataLoader</C>, so workers,
        prefetching and pinned memory work as usual, and <C>model</C> is any{" "}
        <C>nn.Module</C>: your own, or one built from TorchBrain's layers.
      </>
    ),
    figure: <LoopFig />,
  },
];

function Research() {
  return (
    <section className="wide" id="research">
      <div className="wide-inner">
        <div className="wide-head">
          <p className="ref">research</p>
          <h2>Used in twelve papers and preprints so far.</h2>
          <p className="body">
            TorchBrain was developed alongside the POYO family of models. Ten
            further papers and preprints have used it since, two of them from
            groups outside the team.
          </p>
        </div>
        <ol className="papers">
          {PAPERS.map((p) => (
            <li key={p.name}>
              <a href={p.url}>
                <span className="paper-name">{p.name}</span>
                <span className="paper-title">{p.title}</span>
                <span className="paper-venue">{p.venue}</span>
              </a>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function PublicDatasets() {
  return (
    <section className="wide" id="datasets">
      <div className="wide-inner">
        <div className="wide-head">
          <p className="ref">brainsets</p>
          <h2>{NUM_BRAINSETS} public datasets, one command each.</h2>
          <p className="body">
            Each ships as a <C>brainsets</C> pipeline and a ready <C>Dataset</C>{" "}
            class, from archives such as DANDI and OpenNeuro. Swap any of them
            into <C>datasets</C> in the script.
          </p>
        </div>
        <div className="bs-cols">
          {BRAINSET_GROUPS.map((g) => (
            <div key={g.name} className="bs-group">
              <div className="bs-head">
                <span
                  className="bs-swatch"
                  style={{
                    background:
                      g.name === "Spiking"
                        ? "var(--irregular)"
                        : "var(--regular)",
                  }}
                />
                {g.name}
                <span className="bs-count">{g.brainsets.length}</span>
              </div>
              <p className="bs-detail">{g.detail}</p>
              <ul>
                {g.brainsets.map((b) => (
                  <li key={b.id}>
                    <span>{b.id}</span>
                    {b.benchmark && (
                      <span className="bs-bench">{b.benchmark}</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function CopyBlock({ lines }: { lines: string[] }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="copy-block">
      <pre>
        {lines.map((l) => (
          <div key={l}>
            <span className="copy-prompt">$ </span>
            {l}
          </div>
        ))}
      </pre>
      <button
        className="copy-block-btn"
        onClick={() => {
          navigator.clipboard?.writeText(lines.join("\n"));
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
      >
        {copied ? "copied" : "copy"}
      </button>
    </div>
  );
}

function CopyCommand({ command }: { command: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      className="copy"
      onClick={() => {
        navigator.clipboard?.writeText(command);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      title="Copy to clipboard"
    >
      <span className="copy-prompt">$</span> {command}
      <span className="copy-state">{copied ? "copied" : "copy"}</span>
    </button>
  );
}

function NavBar() {
  return (
    <header className="nav">
      <div className="nav-inner">
        <a href="#top" className="wordmark">
          <img src="/images/torchbrain.svg" alt="" width={22} height={22} />
          torch_brain
        </a>
        <nav>
          {PAPER_URL && <a href={PAPER_URL}>Paper</a>}
          <a href={LINKS.docs}>Docs</a>
          <a href={LINKS.github}>GitHub</a>
          <a href={LINKS.discord} className="hide-sm">
            Discord
          </a>
        </nav>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <div className="hero-inner">
      <p className="eyebrow">Open-source PyTorch library · v0.2.3</p>
      <h1>
        Train models on neural recordings with a short, standard PyTorch script.
      </h1>
      <p className="lede">
        TorchBrain is the data layer between your recordings and your model. It
        reads only the time windows and signals each sample needs, picks
        training windows while you train, and feeds a standard <C>DataLoader</C>
        .
      </p>
      <p className="lede lede-small">
        <span className="wide-only">
          The script on the right is a complete pipeline over three public
          datasets. Scroll to read it one step at a time.
        </span>
        <span className="narrow-only">
          Below is a complete pipeline over three public datasets, one step at a
          time.
        </span>
      </p>
      <div className="hero-actions">
        <CopyCommand command="pip install torch torch_brain" />
        <a className="primary" href={LINKS.docs}>
          Read the docs →
        </a>
        <a href={LINKS.github}>GitHub</a>
        {PAPER_URL && <a href={PAPER_URL}>Paper</a>}
      </div>
      <figure className="hero-fig">
        <HeroFig />
        <figcaption className="caption">
          One recording, four fields, one time axis. Synthetic data.
        </figcaption>
      </figure>
    </div>
  );
}

function Close() {
  return (
    <section className="wide close" id="start">
      <div className="wide-inner">
        <div className="wide-head">
          <p className="ref">get started</p>
          <h2>Install it, prepare the datasets, and run the script.</h2>
          <p className="body">
            TorchBrain needs Python 3.10 or newer. The documentation has guides
            for the data format, sampling, batching and adding your own dataset.
            Questions and contributions (new datasets, modalities, benchmarks)
            are welcome on GitHub and Discord.
          </p>
          <div className="close-links">
            <a className="primary" href={LINKS.docs}>
              Read the docs →
            </a>
            <a href={LINKS.github}>GitHub</a>
            <a href={LINKS.discord}>Discord</a>
            {PAPER_URL && <a href={PAPER_URL}>Paper</a>}
          </div>
        </div>
        <div className="close-code">
          <CopyBlock lines={SHELL.map((l) => l.slice(2))} />
          <p className="caption">
            Then run <code>train.py</code> from above, with your own{" "}
            <code>model</code>.
          </p>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="footer">
      <span>© Neuro Galaxy</span>
      <span>torch_brain is released under the Apache-2.0 license.</span>
    </footer>
  );
}

function Landing() {
  const lightings = useMemo<Lighting[]>(
    () => [
      // the hero: the whole file at full strength, no rule
      { text: () => 1, rule: () => 0 },
      ...STATIONS.map((s) => {
        const lit = (key: string) =>
          isLit(s.lines, key.startsWith("s") ? (key as `s${number}`) : +key)
            ? 1
            : 0;
        return { text: lit, rule: lit };
      }),
    ],
    [],
  );
  const { stationRef, registerLine, pane, inner } = useScriptSync(
    lightings,
    NAV_H,
  );
  useStationSnap(NAV_H);

  return (
    <div id="top" className="page">
      <NavBar />
      <main className="script-grid">
        <div className="stations">
          <section className="station station-hero" ref={stationRef(0)}>
            <Hero />
          </section>
          {STATIONS.map((s, i) => (
            <section
              key={s.id}
              id={s.id}
              className="station"
              ref={stationRef(i + 1)}
            >
              <div className="station-inner">
                <p className="ref">{rangesLabel(s.lines)}</p>
                <div className="excerpt-wrap">
                  <ScriptExcerpt shell={s.lines.shell} py={s.lines.py} />
                </div>
                {s.figureFirst && (
                  <div className="figure figure-lead">{s.figure}</div>
                )}
                <h2>{s.title}</h2>
                <p className="body">{s.body}</p>
                {!s.figureFirst && s.figure && (
                  <div className="figure">{s.figure}</div>
                )}
                {s.after}
              </div>
            </section>
          ))}
        </div>
        <aside className="code-col" aria-label="train.py">
          <div className="pane" ref={pane}>
            <div className="pane-inner" ref={inner}>
              <FullScript registerLine={registerLine} />
            </div>
          </div>
        </aside>
      </main>
      <PublicDatasets />
      <Research />
      <Close />
      <Footer />
    </div>
  );
}

export default Landing;
