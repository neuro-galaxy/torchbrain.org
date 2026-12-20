import { useState, type CSSProperties, type ReactNode } from "react";
import HeroField from "../components/HeroField";
import {
  CrossDatasetFigure,
  LazyFigure,
  SliceFigure,
} from "../components/Figures";
import {
  BRAINSET_GROUPS,
  LINKS,
  NUM_BRAINSETS,
  PAPER_URL,
  PAPERS,
} from "../lib/content";
import "./Landing.css";

const INSTALL = "pip install torch torch_brain";

function CopyCommand({
  command,
  big = false,
}: {
  command: string;
  big?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard unavailable: the command stays selectable */
    }
  };
  return (
    <div className={big ? "cmd cmd-big" : "cmd"}>
      <code>
        <span className="cmd-prompt" aria-hidden="true">
          $
        </span>
        {command}
      </code>
      <button type="button" onClick={copy} aria-label={`Copy "${command}"`}>
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

function GitHubIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      width="18"
      height="18"
      aria-hidden="true"
      fill="currentColor"
    >
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}

function Code({ children }: { children: string }) {
  return (
    <pre className="code">
      <code>{children}</code>
    </pre>
  );
}

function Nav() {
  return (
    <header className="nav">
      <a className="nav-brand" href="#top" aria-label="torch_brain home">
        <img src="/images/torchbrain.svg" alt="" width="28" height="28" />
        <span>torch_brain</span>
      </a>
      <nav aria-label="Primary">
        <a href="#data">Data</a>
        <a href="#training">Training</a>
        <a href="#research">Research</a>
        {PAPER_URL && <a href={PAPER_URL}>Paper</a>}
        <a href={LINKS.docs}>Docs</a>
        <a
          className="nav-gh"
          href={LINKS.github}
          aria-label="torch_brain on GitHub"
        >
          <GitHubIcon />
        </a>
      </nav>
    </header>
  );
}

function Hero() {
  return (
    <section className="hero" id="top">
      <HeroField />
      <div className="hero-veil" aria-hidden="true" />
      <div className="hero-copy wrap">
        <p className="eyebrow">Open source · Built for PyTorch</p>
        <h1>
          Deep learning
          <br />
          for the <em>brain</em>,
          <br />
          built on time.
        </h1>
        <p className="lede">
          <strong>torch_brain</strong> lets you train across neural recordings.
          Sample spikes, field potentials and calcium traces by time, then feed
          them into your PyTorch model.
        </p>
        <div className="hero-actions">
          <CopyCommand command={INSTALL} />
          <div className="hero-links">
            <a className="btn btn-primary" href={LINKS.docs}>
              Read the docs
            </a>
            <a className="btn" href={LINKS.github}>
              <GitHubIcon /> GitHub
            </a>
          </div>
        </div>
      </div>
      <p className="hero-caption wrap" aria-hidden="true">
        Each row is a neuron. Each tick is a spike. The blue band selects a time
        window.
      </p>
    </section>
  );
}

function Chapter({
  id,
  num,
  kicker,
  title,
  children,
  figure,
  flip = false,
}: {
  id?: string;
  num: string;
  kicker: string;
  title: ReactNode;
  children: ReactNode;
  figure: ReactNode;
  flip?: boolean;
}) {
  return (
    <section className={flip ? "chapter chapter-flip" : "chapter"} id={id}>
      <div className="wrap chapter-grid">
        <div className="chapter-text">
          <p className="kicker">
            <span>{num}</span> {kicker}
          </p>
          <h2>{title}</h2>
          {children}
        </div>
        <div className="chapter-figure">{figure}</div>
      </div>
    </section>
  );
}

function Pipeline() {
  const steps = [
    {
      name: "Sampler",
      note: "decides what to load",
      code: "TrialSampler(...)",
    },
    {
      name: "DatasetIndex",
      note: "a recording and a window",
      code: "(rid, start, end)",
    },
    {
      name: "Dataset",
      note: "decides how it becomes tensors",
      code: "__getitem__(index)",
    },
    {
      name: "DataLoader",
      note: "plain PyTorch from here",
      code: "for X, Y in loader",
    },
  ];
  return (
    <ol className="pipeline" aria-label="Training data flow">
      {steps.map((s) => (
        <li key={s.name}>
          <span className="pl-name">{s.name}</span>
          <code>{s.code}</code>
          <span className="pl-note">{s.note}</span>
        </li>
      ))}
    </ol>
  );
}

function Research() {
  return (
    <section className="research" id="research">
      <div className="wrap">
        <p className="kicker">
          <span>05</span> Research
        </p>
        <h2>
          TorchBrain in <em>research.</em>
        </h2>
        <p className="section-lede">
          Decoders, self-supervised models, multimodal pretraining and
          benchmarks, all built with torch_brain.
        </p>
        <ul className="papers">
          {PAPERS.map((p) => (
            <li key={p.name}>
              <a href={p.url}>
                <span className="paper-name">{p.name}</span>
                <span className="paper-title">{p.title}</span>
                <span className="paper-meta">
                  {p.venue} <i>·</i> {p.tag}
                </span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Install() {
  return (
    <section className="install" id="install">
      <div className="install-glow" aria-hidden="true" />
      <div className="wrap install-inner">
        <img
          src="/images/torchbrain.svg"
          alt=""
          className="install-logo"
          width="120"
          height="120"
        />
        <h2>Start in one line.</h2>
        <CopyCommand command={INSTALL} big />
        <p className="install-notes">
          Python 3.10+. Only need the data format and dataset pipelines? Skip{" "}
          <code>torch</code> and run <code>pip install torch_brain</code>.
        </p>
        <div className="install-links">
          <a href={LINKS.docs}>
            <span>Documentation</span>
            <small>Guides, tutorials and API reference</small>
          </a>
          <a href={LINKS.github}>
            <span>GitHub</span>
            <small>Source, examples and issues</small>
          </a>
          <a href={LINKS.discord}>
            <span>Discord</span>
            <small>Ask questions, share models</small>
          </a>
        </div>
        <p className="install-agents">
          Working with an AI coding agent? <code>brainsets skill install</code>{" "}
          copies bundled Agent Skills into your project.
        </p>
      </div>
    </section>
  );
}

function Landing() {
  return (
    <>
      <a className="skip" href="#data">
        Skip to content
      </a>
      <Nav />
      <main>
        <Hero />

        <Chapter
          id="data"
          num="01"
          kicker="The data format"
          title={
            <>
              One recording.
              <br />
              Every clock, <em>in sync</em>.
            </>
          }
          figure={<SliceFigure />}
        >
          <p>
            Neural data never arrives on one clock. Spikes are irregular events,
            LFP is sampled at hundreds of Hz, and trials are intervals. A
            torch_brain <code>Data</code> object holds them side by side, each
            with its own native timing.
          </p>
          <p>
            Slice it by <em>time</em>, and every modality is cut consistently,
            whatever its sampling rate.
          </p>
          <Code>{`window = data.slice(1.0, 3.0)
# spikes -> events in [1, 3)
# lfp    -> 500 samples @ 250 Hz
# trials -> 2 trials`}</Code>
        </Chapter>

        <Chapter
          num="02"
          kicker="Lazy loading"
          title={
            <>
              Read only
              <br />
              what you <em>touch</em>.
            </>
          }
          figure={<LazyFigure />}
          flip
        >
          <p>
            Recordings stay on disk until you ask for them. A slice reads only
            the requested time window, and only the attributes your code
            actually accesses are loaded into memory.
          </p>
          <p>
            Hours of multi-channel recordings, with no need to pre-cut them into
            fixed-length chunks.
          </p>
        </Chapter>

        <section className="chapter" id="training">
          <div className="wrap">
            <div className="chapter-text chapter-text-wide">
              <p className="kicker">
                <span>03</span> Training pipelines
              </p>
              <h2>
                Pick training windows
                <br />
                <em>on the fly.</em>
              </h2>
              <p>
                A <code>Sampler</code> chooses which windows to load. Your{" "}
                <code>Dataset</code> turns them into tensors. Change the sampler
                to try a new window length or align samples to trials, all with
                the same PyTorch training loop.
              </p>
            </div>
            <Pipeline />
            <Code>{`# Example dataset for reaching trials
class MyDataset(PeiPandarinathNLB2021):
    def get_sampling_intervals(self):        # WHICH windows are samples
        return {rid: self.get_recording(rid).trials for rid in self.recording_ids}

    def __getitem__(self, index):            # HOW a window becomes tensors
        data = super().__getitem__(index)    # lazily cropped slice
        X = bin_spikes(data.spikes, num_units=len(data.units), bin_size=0.05)
        return torch.from_numpy(X).float(), torch.from_numpy(data.hand.vel).float()

dataset = MyDataset(recording_ids=["jenkins_maze_train"])
sampler = TrialSampler(sampling_intervals=dataset.get_sampling_intervals())
loader = DataLoader(dataset, sampler=sampler, batch_size=1)`}</Code>
          </div>
        </section>

        <Chapter
          num="04"
          kicker="Cross-dataset training"
          title={
            <>
              Many datasets.
              <br />
              Many modalities.
              <br />
              <em>One model.</em>
            </>
          }
          figure={<CrossDatasetFigure />}
        >
          <p>
            Combine recordings across subjects and labs in a{" "}
            <code>NestedDataset</code>. Your transforms map each signal to the
            inputs your model expects. Pad or chain variable-length samples to
            build each batch.
          </p>
          <p>
            <strong>{NUM_BRAINSETS} public datasets</strong> ship as ready-made
            pipelines, including the NLB, FALCON and Neuroprobe benchmarks.
          </p>
        </Chapter>

        <section
          className="brainsets"
          aria-label="Datasets shipped with torch_brain"
        >
          <div className="wrap brainset-cols">
            {BRAINSET_GROUPS.map((g) => (
              <div
                key={g.name}
                className="brainset-col"
                style={{ "--accent": g.color } as CSSProperties}
              >
                <h3>
                  {g.name} <small>{g.detail}</small>
                </h3>
                <ul>
                  {g.brainsets.map((b) => (
                    <li key={b.id}>
                      {b.id}
                      {b.benchmark && (
                        <span className="bench">{b.benchmark}</span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <Research />
        <Install />
      </main>
      <footer className="footer">
        <div className="wrap footer-inner">
          <span>© Neuro Galaxy</span>
          <span>
            <a href={LINKS.github}>GitHub</a> · <a href={LINKS.docs}>Docs</a> ·{" "}
            <a href={LINKS.discord}>Discord</a>
          </span>
        </div>
      </footer>
    </>
  );
}

export default Landing;
