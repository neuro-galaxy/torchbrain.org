// Text content and links used across the landing page.

export const LINKS = {
  github: "https://github.com/neuro-galaxy/torch_brain",
  docs: "https://torch-brain.readthedocs.io/en/latest/",
  discord: "https://discord.gg/kQNKA6B8ZC",
  dataGuide:
    "https://torch-brain.readthedocs.io/en/latest/guides/data/index.html",
  ioGuide: "https://torch-brain.readthedocs.io/en/latest/guides/data/io.html",
  samplingGuide:
    "https://torch-brain.readthedocs.io/en/latest/guides/training/sampling/index.html",
  pipelineGuide:
    "https://torch-brain.readthedocs.io/en/latest/guides/pipeline/index.html",
};

// Set this once the paper is out, to show "Read the paper" buttons.
export const PAPER_URL: string | null = null;

/* -------------------------------------------------------------------------- */
/* Brainsets shipped with torch_brain (torch_brain/pipeline/brainsets-pipelines) */
/* -------------------------------------------------------------------------- */

export interface BrainsetGroup {
  name: string;
  detail: string;
  color: string; // css color
  brainsets: { id: string; benchmark?: string }[];
}

export const BRAINSET_GROUPS: BrainsetGroup[] = [
  {
    name: "Spiking",
    detail: "Utah arrays, Neuropixels",
    color: "var(--color-spikes)",
    brainsets: [
      { id: "perich_miller_population_2018" },
      { id: "churchland_shenoy_neural_2012" },
      { id: "odoherty_sabes_nonhuman_2017" },
      { id: "vollan_moser_alternating_2025" },
      { id: "pei_pandarinath_nlb_2021", benchmark: "NLB" },
      { id: "karpowicz_pandarinath_falcon_h1_2024", benchmark: "FALCON" },
      { id: "karpowicz_pandarinath_falcon_m1_2024", benchmark: "FALCON" },
      { id: "karpowicz_pandarinath_falcon_m2_2024", benchmark: "FALCON" },
    ],
  },
  {
    name: "Calcium imaging",
    detail: "two-photon",
    color: "var(--color-calcium)",
    brainsets: [{ id: "allen_visual_coding_ophys_2016" }],
  },
  {
    name: "iEEG",
    detail: "sEEG, ECoG",
    color: "var(--color-ieeg)",
    brainsets: [
      { id: "neuroprobe_2025", benchmark: "Neuroprobe" },
      { id: "kochi_visualnaming_ds006914" },
    ],
  },
  {
    name: "EEG",
    detail: "scalp, sleep",
    color: "var(--color-eeg)",
    brainsets: [
      { id: "kemp_sleep_edf_2013" },
      { id: "klinzing_sleep_ds005555" },
      { id: "shirazi_hbnr1_ds005505" },
    ],
  },
];

export const NUM_BRAINSETS = BRAINSET_GROUPS.reduce(
  (n, g) => n + g.brainsets.length,
  0,
);


/* -------------------------------------------------------------------------- */
/* Research built with torch_brain                                            */
/* -------------------------------------------------------------------------- */

export interface Paper {
  name: string;
  title: string;
  venue: string;
  tag: string;
  url: string;
}

export const PAPERS: Paper[] = [
  {
    name: "POYO",
    title: "A Unified, Scalable Framework for Neural Population Decoding",
    venue: "NeurIPS 2023",
    tag: "Decoding",
    url: "https://openreview.net/forum?id=Bh3GKwA6G1",
  },
  {
    name: "POYO+",
    title:
      "Multi-session, multi-task neural decoding from distinct cell-types and brain regions",
    venue: "ICLR 2025",
    tag: "Decoding",
    url: "https://openreview.net/forum?id=IuU0wcO0mo",
  },
  {
    name: "NuCLR",
    title:
      "Know Thyself by Knowing Others: Learning Neuron Identity from Population Context",
    venue: "NeurIPS 2025",
    tag: "Self-supervised",
    url: "https://arxiv.org/abs/2512.01199",
  },
  {
    name: "POSSM",
    title:
      "Generalizable, real-time neural decoding with hybrid state-space models",
    venue: "NeurIPS 2025",
    tag: "Real-time decoding",
    url: "https://arxiv.org/abs/2506.05320",
  },
  {
    name: "MOJO",
    title:
      "Leveraging unlabelled data for generalizable neural population decoding",
    venue: "arXiv 2026",
    tag: "Self-supervised",
    url: "https://arxiv.org/abs/2607.14086",
  },
  {
    name: "BeeMO",
    title: "Scaling Neural Motor Decoding via Decoupled Behavioral Pretraining",
    venue: "arXiv 2026",
    tag: "Behavioral pretraining",
    url: "https://arxiv.org/abs/2611.08263",
  },
  {
    name: "Charmander",
    title:
      "A scalable self-supervised method for modeling human intracranial recordings during natural behavior",
    venue: "NeurIPS 2025 Workshop",
    tag: "Self-supervised",
    url: "https://openreview.net/forum?id=CdP8Y4K4fz",
  },
  {
    name: "SCaPOYO",
    title:
      "Unified Pretraining on Mixed Optophysiology and Electrophysiology Data Across Brain Regions",
    venue: "NeurIPS 2025 Workshop",
    tag: "Multimodal",
    url: "https://openreview.net/forum?id=bM3ZR0MK0f",
  },
  {
    name: "POMME",
    title:
      "Towards a generalizable, unified framework for multimodal neural decoding",
    venue: "NeurIPS 2025 Workshop",
    tag: "Multimodal",
    url: "https://openreview.net/forum?id=ZMRxom1HKo",
  },
  {
    name: "BrainWideBench",
    title:
      "Benchmarking large-scale pretraining and across-animal transfer in multi-region neural recordings",
    venue: "arXiv 2026",
    tag: "Benchmark",
    url: "https://arxiv.org/abs/2609.22064",
  },
  {
    name: "iMINDBench",
    title: "iEEG Multi-Institution Neural Decoding Benchmark",
    venue: "arXiv 2026",
    tag: "Benchmark",
    url: "https://arxiv.org/abs/2609.18104",
  },
  {
    name: "NTT",
    title:
      "Evaluating Neural Data Tokenizers: A Framework for Assessing Learned Representations of Spiking Activity",
    venue: "NeurIPS 2026",
    tag: "Benchmark",
    url: "https://openreview.net/pdf/e32378f8cb009eea94cfe1fbe3505a3e2da4a23a.pdf",
  },
];
