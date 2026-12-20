import { useState } from "react";
import {
  CollateFigure,
  LazyFigure,
  ModalityGlyph,
  MultiRecordingFigure,
  RecordingFigure,
  SamplerFigure,
  TransformsFigure,
} from "../figures/Figures";
import { BRAINSET_GROUPS, LINKS, NUM_BRAINSETS, PAPERS } from "../lib/content";

const INSTALL = "pip install torch torch_brain";

function CopyInstall() {
  const [copied, setCopied] = useState(false);
  return (
    <div className="install">
      <code>
        <span className="prompt" aria-hidden="true">
          ${" "}
        </span>
        {INSTALL}
      </code>
      <button
        type="button"
        onClick={() => {
          navigator.clipboard?.writeText(INSTALL).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1600);
          });
        }}
      >
        <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
      </button>
    </div>
  );
}

function Code({ children }: { children: string }) {
  return (
    <pre className="code">
      <code>{children}</code>
    </pre>
  );
}

function Plate({
  n,
  id,
  kicker,
  title,
  children,
  figure,
  caption,
  wide = false,
}: {
  n: string;
  id: string;
  kicker: string;
  title: React.ReactNode;
  children: React.ReactNode;
  figure: React.ReactNode;
  caption: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <section className={`plate ${wide ? "plate-wide" : ""}`} id={id} aria-labelledby={`${id}-h`}>
      <div className="plate-text">
        <p className="plate-no">
          <span>Plate {n}</span>
          <span className="kicker">{kicker}</span>
        </p>
        <h2 id={`${id}-h`}>{title}</h2>
        {children}
      </div>
      <figure className="plate-fig">
        {figure}
        <figcaption>{caption}</figcaption>
      </figure>
    </section>
  );
}

export default function Landing() {
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>

      <header className="masthead">
        <div className="wrap masthead-row">
          <a className="brand" href="#top" aria-label="torch_brain, home">
            <img src="/images/torchbrain.svg" alt="" width={28} height={28} />
            <span>torch_brain</span>
          </a>
          <nav aria-label="Primary">
            <a href="#plates">Features</a>
            <a href="#brainsets">Datasets</a>
            <a href="#research">Research</a>
            <a href={LINKS.docs}>Docs</a>
            <a href={LINKS.github} className="nav-gh">
              GitHub ↗
            </a>
          </nav>
        </div>
      </header>

      <main id="main">
        {/* ------------------------------------------------------------ hero */}
        <section className="hero wrap" id="top">
          <div className="hero-meta">
            <span>A field guide</span>
            <span>Deep learning for neuroscience</span>
            <span>PyTorch · Python ≥ 3.10 · open source</span>
          </div>
          <h1>
            Neural data,
            <br />
            <em>sliced by time.</em>
          </h1>
          <div className="hero-grid">
            <div className="hero-copy">
              <p className="lede">
                <strong>torch_brain</strong> is an end-to-end framework for
                building deep learning models and training pipelines for
                neuroscience. It pairs a lightweight, time-based data format
                with PyTorch building blocks: datasets, samplers, collators,
                <code>nn.Module</code>s and models.
              </p>
              <CopyInstall />
              <p className="small">
                Only need the data format and pipelines? Skip <code>torch</code>:{" "}
                <code>pip install torch_brain</code>.
              </p>
              <div className="ctas">
                <a className="btn btn-ink" href={LINKS.docs}>
                  Read the documentation
                </a>
                <a className="btn" href={LINKS.github}>
                  View on GitHub
                </a>
              </div>
            </div>
            <figure className="hero-fig">
              <RecordingFigure />
              <figcaption>
                <b>Fig. 1.</b> One recording, many clocks. Spikes arrive as
                irregular events, LFP and behavior at their own sampling rates,
                trials as intervals. <code>data.slice(1.0, 3.0)</code> cuts{" "}
                <em>all</em> of them consistently, in seconds, not samples.
              </figcaption>
            </figure>
          </div>
        </section>

        <section className="index wrap" aria-label="Contents">
          <ol>
            <li><a href="#data"><span>I</span>The Data object</a></li>
            <li><a href="#lazy"><span>II</span>Lazy loading</a></li>
            <li><a href="#samplers"><span>III</span>Samplers</a></li>
            <li><a href="#multi"><span>IV</span>Many recordings</a></li>
            <li><a href="#collate"><span>V</span>Collation</a></li>
            <li><a href="#transforms"><span>VI</span>Augmentations</a></li>
            <li><a href="#brainsets"><span>VII</span>Brainsets</a></li>
            <li><a href="#research"><span>VIII</span>Research</a></li>
          </ol>
        </section>

        <div id="plates" className="wrap">
          <Plate
            n="I"
            id="data"
            kicker="torch_brain.data"
            title={
              <>
                Every modality, <em>one</em> time axis.
              </>
            }
            figure={
              <Code>{`from torch_brain.data import (
    Data, IrregularTimeSeries, RegularTimeSeries, Interval,
)

data = Data(
    spikes=IrregularTimeSeries(          # event stream
        timestamps=[0.1, 0.2, 0.3, 2.1, 2.2, 2.3],
        unit_index=[0, 0, 1, 0, 1, 2],
        domain="auto",
    ),
    lfp=RegularTimeSeries(               # 4 s @ 250 Hz
        raw=np.zeros((1000, 3)), sampling_rate=250.0,
    ),
    trials=Interval(start=[0.0, 1.0, 2.0], end=[1.0, 2.0, 3.0]),
    domain=Interval(0.0, 4.0),
)

window = data.slice(1.0, 3.0)
# spikes -> 3 events   lfp -> 500 samples   trials -> 2`}</Code>
            }
            caption={
              <>
                <b>Fig. 2.</b> The README example. Slicing returns a new{" "}
                <code>Data</code> whose timestamps are relative to the window.
              </>
            }
          >
            <p>
              A recording is a <code>Data</code> object holding heterogeneous,
              time-aware modalities: regularly sampled signals (LFP, EEG,
              calcium traces), irregular event streams (spikes), interval
              annotations (trials, sleep stages) and plain arrays (unit and
              channel metadata).
            </p>
            <p>
              Because everything is indexed in seconds, you never juggle sample
              indices across sampling rates. Fig. 1 above is this object, drawn.
            </p>
            <a className="more" href={LINKS.dataGuide}>
              Data guide →
            </a>
          </Plate>

          <Plate
            n="II"
            id="lazy"
            kicker="HDF5, on demand"
            title={
              <>
                Read the window, <em>not</em> the file.
              </>
            }
            figure={<LazyFigure />}
            caption={
              <>
                <b>Fig. 3.</b> Red cells are the only bytes read from disk:
                chunks inside the slice, for the attributes your{" "}
                <code>__getitem__</code> actually touches.
              </>
            }
          >
            <p>
              Recordings live on disk as HDF5 and are opened lazily. A slice
              loads only the requested time range, and only the attributes you
              access are materialized into memory.
            </p>
            <p>
              Hours-long sessions with hundreds of channels stay cheap to
              sample from, so data loading keeps pace with the GPU.
            </p>
            <a className="more" href={LINKS.ioGuide}>
              I/O guide →
            </a>
          </Plate>

          <Plate
            n="III"
            id="samplers"
            kicker="torch_brain.samplers"
            title={
              <>
                A dataset indexed by <em>time</em>, not integers.
              </>
            }
            figure={<SamplerFigure />}
            caption={
              <>
                <b>Fig. 4.</b> Same recording, three samplers. Each emits{" "}
                <code>DatasetIndex(recording_id, start, end)</code>; the
                dataset turns it into tensors.
              </>
            }
          >
            <p>
              A <code>Sampler</code> decides <em>what</em> to load; the{" "}
              <code>Dataset</code> decides <em>how</em>. Windows can be random
              and overlapping for training, tiled for evaluation, aligned to
              trials, or split across GPUs with the distributed samplers.
            </p>
            <p>
              Everything downstream, the <code>DataLoader</code>, the model and
              the loop, stays plain PyTorch.
            </p>
            <a className="more" href={LINKS.samplingGuide}>
              Sampling guide →
            </a>
          </Plate>

          <Plate
            n="IV"
            id="multi"
            kicker="torch_brain.nn · NestedDataset"
            title={
              <>
                Many recordings, <em>one</em> model.
              </>
            }
            figure={<MultiRecordingFigure />}
            caption={
              <>
                <b>Fig. 5.</b> Sessions differ in unit count, region and
                modality. Per-unit embeddings let one network read them all.
              </>
            }
          >
            <p>
              Compose datasets from different labs with{" "}
              <code>NestedDataset</code>; recording ids are namespaced so
              nothing collides. <code>InfiniteVocabEmbedding</code> gives every
              unit or channel its own learned token, so a new session adds
              vocabulary rather than a new model.
            </p>
            <p>
              Building blocks such as <code>RotaryCrossAttention</code> and{" "}
              <code>RotaryTimeEmbedding</code> work on continuous timestamps,
              and a reference <code>POYO</code> implementation ships in{" "}
              <code>torch_brain.models</code>.
            </p>
          </Plate>

          <Plate
            n="V"
            id="collate"
            kicker="torch_brain.batching"
            title={
              <>
                Batches of <em>uneven</em> length.
              </>
            }
            figure={<CollateFigure />}
            caption={
              <>
                <b>Fig. 6.</b> Pad to a rectangle with a mask, or chain into
                one flat sequence with a batch index. Mix both in one sample.
              </>
            }
          >
            <p>
              Two windows of the same length rarely hold the same number of
              spikes. Wrap fields with <code>pad(...)</code>,{" "}
              <code>pad8(...)</code> or <code>chain(...)</code> and the collate
              function batches each one the right way.
            </p>
          </Plate>

          <Plate
            n="VI"
            id="transforms"
            kicker="torch_brain.transforms"
            wide
            title={
              <>
                Augment the <em>recording</em>, before it becomes a tensor.
              </>
            }
            figure={<TransformsFigure />}
            caption={
              <>
                <b>Fig. 7.</b> Transforms act on <code>Data</code> objects, so
                they work for any modality and keep timestamps consistent.
              </>
            }
          >
            <p>
              <code>UnitDropout</code>, <code>RandomTimeScaling</code>,{" "}
              <code>RandomCrop</code>, <code>UnitFilter</code> and{" "}
              <code>BinSpikes</code> compose like torchvision transforms.
            </p>
          </Plate>
        </div>

        {/* -------------------------------------------------------- brainsets */}
        <section className="brainsets wrap" id="brainsets" aria-labelledby="brainsets-h">
          <div className="section-head">
            <p className="plate-no">
              <span>Plate VII</span>
              <span className="kicker">brainsets CLI</span>
            </p>
            <h2 id="brainsets-h">
              {NUM_BRAINSETS} public datasets, <em>one command</em> each.
            </h2>
            <p className="section-lede">
              The bundled <code>brainsets</code> CLI downloads raw data from
              DANDI, OpenNeuro and other archives, then processes it into the
              torch_brain format. Each has a matching <code>Dataset</code>{" "}
              class, ready to subclass.
            </p>
          </div>

          <div className="bs-grid">
            <div className="bs-cmd">
              <Code>{`$ brainsets config         # pick raw/ and processed/ dirs
$ brainsets list           # see what's available
$ brainsets prepare perich_miller_population_2018`}</Code>
              <Code>{`from torch_brain.datasets import (
    PerichMillerPopulation2018,
)

ds = PerichMillerPopulation2018(root="data/processed")`}</Code>
              <p className="small">
                Write your own pipeline and share it as a plugin.{" "}
                <a href={LINKS.pipelineGuide}>Pipeline guide →</a>
              </p>
            </div>

            <div className="bs-table" role="list">
              {BRAINSET_GROUPS.map((g) => (
                <div className="bs-group" key={g.name} role="listitem">
                  <div className="bs-group-head">
                    <ModalityGlyph kind={g.name} />
                    <h3>{g.name}</h3>
                    <span>{g.detail}</span>
                  </div>
                  <ul>
                    {g.brainsets.map((b) => (
                      <li key={b.id}>
                        <code>{b.id}</code>
                        {b.benchmark && <span className="tag">{b.benchmark}</span>}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* --------------------------------------------------------- research */}
        <section className="research wrap" id="research" aria-labelledby="research-h">
          <div className="section-head">
            <p className="plate-no">
              <span>Plate VIII</span>
              <span className="kicker">Bibliography</span>
            </p>
            <h2 id="research-h">
              Research <em>built on</em> torch_brain.
            </h2>
            <p className="section-lede">
              From foundation models for neural decoding to benchmarks across
              species and recording types.
            </p>
          </div>
          <ol className="refs">
            {PAPERS.map((p, i) => (
              <li key={p.name}>
                <span className="ref-no">[{i + 1}]</span>
                <div>
                  <a href={p.url}>
                    <strong>{p.name}</strong>
                    <span className="ref-title">{p.title}</span>
                  </a>
                  <span className="ref-meta">
                    {p.venue} · {p.tag}
                  </span>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {/* ----------------------------------------------------- get started */}
        <section className="start wrap" aria-labelledby="start-h">
          <h2 id="start-h">
            Start in a <em>minute</em>.
          </h2>
          <div className="start-grid">
            <div>
              <h3>1. Install</h3>
              <CopyInstall />
            </div>
            <div>
              <h3>2. Prepare a dataset</h3>
              <Code>{`brainsets prepare pei_pandarinath_nlb_2021`}</Code>
            </div>
            <div>
              <h3>3. Train</h3>
              <p>
                Follow the readable training scripts in{" "}
                <a href={`${LINKS.github}/tree/main/examples`}>examples/</a>, or
                bring the bundled agent skills into your project with{" "}
                <code>brainsets skill install</code>.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="colophon">
        <div className="wrap colophon-row">
          <div className="brand">
            <img src="/images/torchbrain.svg" alt="" width={24} height={24} />
            <span>torch_brain</span>
          </div>
          <nav aria-label="Footer">
            <a href={LINKS.docs}>Documentation</a>
            <a href={LINKS.github}>GitHub</a>
            <a href={LINKS.discord}>Discord</a>
            <a href="https://pypi.org/project/torch_brain/">PyPI</a>
          </nav>
          <p>Open source, built by the neuro-galaxy community.</p>
        </div>
      </footer>
    </>
  );
}
