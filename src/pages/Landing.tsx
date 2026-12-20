import { useState } from "react";
import { Batch, Reaches, Stack } from "./Signals";
import "./Landing.css";

const github = "https://github.com/neuro-galaxy/torch_brain";
const docs = "https://torch-brain.readthedocs.io/en/latest/";
const tutorial = github + "/tree/main/examples/nlb_maze_minimal";
const install = "pip install torch torch_brain";
// Set this to the public preprint URL when it is available.
const paperUrl: string | null = null;

const papers = [
  [
    "POYO",
    "A Unified, Scalable Framework for Neural Population Decoding",
    "NeurIPS 2023",
    "https://openreview.net/forum?id=Bh3GKwA6G1",
  ],
  [
    "POYO+",
    "Multi-session, multi-task neural decoding from distinct cell-types and brain regions",
    "ICLR 2025",
    "https://openreview.net/forum?id=IuU0wcO0mo",
  ],
  [
    "POSSM",
    "Generalizable, real-time neural decoding with hybrid state-space models",
    "NeurIPS 2025",
    "https://arxiv.org/abs/2506.05320",
  ],
  [
    "SCaPOYO",
    "Unified Pretraining on Mixed Optophysiology and Electrophysiology Data Across Brain Regions",
    "NeurIPS 2025 Workshop",
    "https://openreview.net/forum?id=bM3ZR0MK0f",
  ],
];

function Logo() {
  return (
    <a className="brand" href="#top">
      <img src="/images/torchbrain.svg" alt="" />
      torch_brain
    </a>
  );
}

function Install() {
  const [status, setStatus] = useState("");
  return (
    <button
      className="install"
      aria-label="Copy pip install torch torch_brain"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(install);
          setStatus("Copied");
        } catch {
          setStatus("Select the command to copy");
        }
        window.setTimeout(() => setStatus(""), 2400);
      }}
    >
      <code>{install}</code>
      <svg
        width="17"
        height="17"
        viewBox="0 0 20 20"
        stroke="currentColor"
        strokeWidth="1.5"
        fill="none"
        aria-hidden
      >
        <rect x="7" y="7" width="11" height="11" rx="2" />
        <path d="M4 13a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2" />
      </svg>
      <span role="status">{status}</span>
    </button>
  );
}

function Landing() {
  return (
    <>
      <header id="top">
        <nav className="wrap">
          <Logo />
          <div className="local">
            <a href="#workflow">How it works</a>
            <a href="#datasets">Datasets</a>
            <a href="#research">Research</a>
          </div>
          <div>
            {paperUrl && <a href={paperUrl}>Paper ↗</a>}
            <a href={docs}>Docs ↗</a>
            <a href={github}>GitHub ↗</a>
          </div>
        </nav>
        <div className="wrap hero">
          <div className="pitch">
            <h1>
              Deep learning
              <br />
              on neural data.
            </h1>
            <p>
              TorchBrain is an open-source Python library for training PyTorch
              models across sessions, subjects and labs.
            </p>
            <div className="actions">
              <a className="primary" href={docs}>
                Get started ↗
              </a>
              <Install />
            </div>
          </div>
          <Stack />
        </div>
        <div className="wrap legend">
          <a href="#workflow">↓ &nbsp; Follow a recording</a>
          <span>2 s &nbsp; / &nbsp; One window across all signals</span>
        </div>
      </header>

      <main>
        <section className="wrap" id="workflow">
          <div className="eyebrow">01 &nbsp; / &nbsp; Time-based data</div>
          <h2>What happened during a reach?</h2>
          <p className="intro">
            A neuron fires in an instant. A hand moves continuously. A trial
            spans an interval. TorchBrain puts them on the same clock.
          </p>
          <div className="split">
            <figure className="reaches">
              <Reaches />
              <figcaption>Hand paths across trials · illustration</figcaption>
            </figure>
            <div className="explain">
              <h3>Slice by time.</h3>
              <p>
                Ask for two seconds of a recording and every signal lines up,
                even when the sampling rates differ.
              </p>
              <pre>
                <code>
                  <em>window</em> = recording.slice(2.0, 4.0){"\n\n"}
                  <em>times</em> = window.spikes.timestamps{"\n"}
                  <em>velocity</em> = window.hand.vel
                </code>
              </pre>
              <h3>Read only what you use.</h3>
              <p>
                With lazy loading, accessing spike times reads just that part of
                the recording from disk. The hand velocity stays on disk until
                you request it.
              </p>
              <a className="link" href={docs + "guides/data/index.html"}>
                Explore the data format ↗
              </a>
            </div>
          </div>
        </section>

        <section className="training" id="training">
          <div className="wrap">
            <div className="eyebrow">02 &nbsp; / &nbsp; Training</div>
            <h2>Pick training windows on the fly.</h2>
            <p className="intro">
              Start with a window around each reach. Try longer windows or
              sample at random. Change the sampler and reuse the same files.
            </p>
            <div className="split">
              <div className="explain">
                <h3>Train across labs.</h3>
                <p>
                  Group datasets with <code>NestedDataset</code>. A single
                  sampler can now draw windows from any recording, including
                  recordings made with different instruments.
                </p>
                <h3>Keep your PyTorch loop.</h3>
                <p>
                  Your transforms turn each signal into model inputs. Pad
                  variable-length samples or chain them together, then pass
                  batches from <code>DataLoader</code> to your model.
                </p>
                <a
                  className="link"
                  href={docs + "guides/training/sampling/index.html"}
                >
                  Explore samplers ↗
                </a>
              </div>
              <figure>
                <Batch />
                <figcaption>
                  Example batch · Three two-second windows
                </figcaption>
              </figure>
            </div>
          </div>
        </section>

        <section className="wrap" id="datasets">
          <div className="eyebrow">03 &nbsp; / &nbsp; Public datasets</div>
          <h2>Try it on a real recording.</h2>
          <div className="split">
            <div className="explain">
              <h3>Decode hand velocity from spikes.</h3>
              <p>
                Use the Brainsets command line to download and prepare NLB Maze.
                Follow the training example to predict how a hand moves from
                motor cortex activity.
              </p>
              <a className="link" href={tutorial}>
                Open the training example ↗
              </a>
            </div>
            <div>
              <pre className="shell">
                <code>
                  <em>$</em> {install}
                  {"\n"}
                  <em>$</em> brainsets prepare pei_pandarinath_nlb_2021
                </code>
              </pre>
              <p>
                Explore calcium imaging from the Allen Brain Observatory, sleep
                EEG from Sleep-EDF or intracranial recordings from Neuroprobe.
              </p>
              <a
                className="link"
                href={
                  github + "/tree/main/torch_brain/pipeline/brainsets-pipelines"
                }
              >
                Browse dataset pipelines ↗
              </a>
            </div>
          </div>
        </section>

        <section className="wrap" id="research">
          <div className="eyebrow">04 &nbsp; / &nbsp; Research</div>
          <h2>Built with TorchBrain.</h2>
          <div className="papers">
            {papers.map(([name, title, venue, url]) => (
              <a key={name} href={url}>
                <strong>{name}</strong>
                <span>{title}</span>
                <small>{venue}</small>
                <b>↗</b>
              </a>
            ))}
          </div>
        </section>
      </main>

      <footer>
        <div className="wrap">
          <h2>Bring your own data.</h2>
          <p>
            Write a dataset for your recordings or share a pipeline with the
            community.
          </p>
          <div className="actions">
            <a className="primary" href={docs + "guides/pipeline/index.html"}>
              Pipeline guide ↗
            </a>
            <a href="https://discord.gg/kQNKA6B8ZC">Join Discord ↗</a>
          </div>
          <nav>
            <Logo />
            <div>
              <a href={docs}>Docs ↗</a>
              <a href={github}>GitHub ↗</a>
            </div>
          </nav>
        </div>
      </footer>
    </>
  );
}

export default Landing;
