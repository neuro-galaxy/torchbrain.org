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

// Session ids of perich_miller_population_2018, as built by its pipeline from
// the DANDI:000688 assets (used by the terminal animation).
export const PERICH_SESSIONS = [
  "c_20131003_center_out_reaching",
  "c_20131009_random_target_reaching",
  "c_20131010_random_target_reaching",
  "c_20131011_random_target_reaching",
  "c_20131022_center_out_reaching",
  "c_20131023_center_out_reaching",
  "c_20131028_random_target_reaching",
  "c_20131029_random_target_reaching",
  "c_20131031_center_out_reaching",
  "c_20131101_center_out_reaching",
  "c_20131203_center_out_reaching",
  "c_20131204_center_out_reaching",
  "c_20131209_random_target_reaching",
  "c_20131210_random_target_reaching",
  "c_20131212_random_target_reaching",
  "c_20131213_random_target_reaching",
  "c_20131217_random_target_reaching",
  "c_20131218_random_target_reaching",
  "c_20131219_center_out_reaching",
  "c_20131220_center_out_reaching",
  "c_20150309_center_out_reaching",
  "c_20150311_center_out_reaching",
  "c_20150312_center_out_reaching",
  "c_20150313_center_out_reaching",
  "c_20150316_random_target_reaching",
  "c_20150317_random_target_reaching",
  "c_20150318_random_target_reaching",
  "c_20150319_center_out_reaching",
  "c_20150320_random_target_reaching",
  "c_20150629_center_out_reaching",
  "c_20150630_center_out_reaching",
  "c_20150701_center_out_reaching",
  "c_20150703_center_out_reaching",
  "c_20150706_center_out_reaching",
  "c_20150707_center_out_reaching",
  "c_20150708_center_out_reaching",
  "c_20150709_center_out_reaching",
  "c_20150710_center_out_reaching",
  "c_20150713_center_out_reaching",
  "c_20150714_center_out_reaching",
  "c_20150715_center_out_reaching",
  "c_20150716_center_out_reaching",
  "c_20151103_center_out_reaching",
  "c_20151104_center_out_reaching",
  "c_20151106_center_out_reaching",
  "c_20151109_center_out_reaching",
  "c_20151110_center_out_reaching",
  "c_20151112_center_out_reaching",
  "c_20151113_center_out_reaching",
  "c_20151116_center_out_reaching",
  "c_20151117_center_out_reaching",
  "c_20151119_center_out_reaching",
  "c_20151120_center_out_reaching",
  "c_20151201_center_out_reaching",
  "c_20160909_center_out_reaching",
  "c_20160912_center_out_reaching",
  "c_20160914_center_out_reaching",
  "c_20160915_center_out_reaching",
  "c_20160919_center_out_reaching",
  "c_20160921_center_out_reaching",
  "c_20160923_center_out_reaching",
  "c_20160929_center_out_reaching",
  "c_20161005_center_out_reaching",
  "c_20161006_center_out_reaching",
  "c_20161007_center_out_reaching",
  "c_20161011_center_out_reaching",
  "c_20161013_center_out_reaching",
  "c_20161021_center_out_reaching",
  "j_20160405_center_out_reaching",
  "j_20160406_center_out_reaching",
  "j_20160407_center_out_reaching",
  "m_20140114_random_target_reaching",
  "m_20140115_random_target_reaching",
  "m_20140116_random_target_reaching",
  "m_20140203_center_out_reaching",
  "m_20140214_random_target_reaching",
  "m_20140217_center_out_reaching",
  "m_20140218_center_out_reaching",
  "m_20140221_random_target_reaching",
  "m_20140224_random_target_reaching",
  "m_20140303_center_out_reaching",
  "m_20140304_center_out_reaching",
  "m_20140306_center_out_reaching",
  "m_20140307_center_out_reaching",
  "m_20140626_center_out_reaching",
  "m_20140627_center_out_reaching",
  "m_20140929_center_out_reaching",
  "m_20141203_center_out_reaching",
  "m_20150511_center_out_reaching",
  "m_20150512_center_out_reaching",
  "m_20150610_center_out_reaching",
  "m_20150611_center_out_reaching",
  "m_20150612_center_out_reaching",
  "m_20150615_center_out_reaching",
  "m_20150616_center_out_reaching",
  "m_20150617_center_out_reaching",
  "m_20150623_center_out_reaching",
  "m_20150625_center_out_reaching",
  "m_20150626_center_out_reaching",
  "t_20130819_center_out_reaching",
  "t_20130820_random_target_reaching",
  "t_20130821_center_out_reaching",
  "t_20130822_random_target_reaching",
  "t_20130823_center_out_reaching",
  "t_20130830_random_target_reaching",
  "t_20130903_center_out_reaching",
  "t_20130904_random_target_reaching",
  "t_20130905_center_out_reaching",
  "t_20130906_random_target_reaching",
  "t_20130909_center_out_reaching",
  "t_20130910_random_target_reaching",
];

// Session ids of odoherty_sabes_nonhuman_2017: the stems of the 47 .mat files
// in Zenodo record 3854034, which its pipeline uses as session ids.
export const ODOHERTY_SESSIONS = [
  "indy_20160407_02",
  "indy_20160411_01",
  "indy_20160411_02",
  "indy_20160418_01",
  "indy_20160419_01",
  "indy_20160420_01",
  "indy_20160426_01",
  "indy_20160622_01",
  "indy_20160624_03",
  "indy_20160627_01",
  "indy_20160630_01",
  "indy_20160915_01",
  "indy_20160916_01",
  "indy_20160921_01",
  "indy_20160927_04",
  "indy_20160927_06",
  "indy_20160930_02",
  "indy_20160930_05",
  "indy_20161005_06",
  "indy_20161006_02",
  "indy_20161007_02",
  "indy_20161011_03",
  "indy_20161013_03",
  "indy_20161014_04",
  "indy_20161017_02",
  "indy_20161024_03",
  "indy_20161025_04",
  "indy_20161026_03",
  "indy_20161027_03",
  "indy_20161206_02",
  "indy_20161207_02",
  "indy_20161212_02",
  "indy_20161220_02",
  "indy_20170123_02",
  "indy_20170124_01",
  "indy_20170127_03",
  "indy_20170131_02",
  "loco_20170210_03",
  "loco_20170213_02",
  "loco_20170214_02",
  "loco_20170215_02",
  "loco_20170216_02",
  "loco_20170217_02",
  "loco_20170227_04",
  "loco_20170228_02",
  "loco_20170301_05",
  "loco_20170302_02",
];

// Churchland session ids that appear in torch_brain (the pipeline names each
// session "<subject>_<date>_maze"; jenkins_20090912 is used in its CI).
export const CHURCHLAND_SESSIONS = [
  "jenkins_20090912_maze",
  "nitschke_20090910_maze",
  "nitschke_20090920_maze",
];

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
