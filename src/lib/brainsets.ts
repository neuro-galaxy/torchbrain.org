// The 14 brainsets shipped with torch_brain, with what their pipeline files
// say (torch_brain/pipeline/brainsets-pipelines/<id>/pipeline.py on main):
// the Dataset class that reads them and the archive they download from.

export interface BrainsetRow {
  id: string;
  modality: "Spiking" | "Calcium imaging" | "iEEG" | "EEG";
  cls: string;
  benchmark?: string;
  source: { label: string; href: string };
}

const dandi = (n: string) => ({
  label: `DANDI ${n}`,
  href: `https://dandiarchive.org/dandiset/${n}`,
});
const openneuro = (ds: string) => ({
  label: `OpenNeuro ${ds}`,
  href: `https://openneuro.org/datasets/${ds}`,
});

export const BRAINSETS: BrainsetRow[] = [
  {
    id: "perich_miller_population_2018",
    modality: "Spiking",
    cls: "PerichMillerPopulation2018",
    source: dandi("000688"),
  },
  {
    id: "churchland_shenoy_neural_2012",
    modality: "Spiking",
    cls: "ChurchlandShenoyNeural2012",
    source: dandi("000070"),
  },
  {
    id: "odoherty_sabes_nonhuman_2017",
    modality: "Spiking",
    cls: "OdohertySabesNonhuman2017",
    source: {
      label: "Zenodo 3854034",
      href: "https://zenodo.org/records/3854034",
    },
  },
  {
    id: "vollan_moser_alternating_2025",
    modality: "Spiking",
    cls: "VollanMoserAlternating2025",
    source: { label: "EBRAINS", href: "https://doi.org/10.25493/R5FR-EDG" },
  },
  {
    id: "pei_pandarinath_nlb_2021",
    modality: "Spiking",
    cls: "PeiPandarinathNLB2021",
    benchmark: "NLB",
    source: dandi("000140"),
  },
  {
    id: "karpowicz_pandarinath_falcon_h1_2024",
    modality: "Spiking",
    cls: "KarpowiczPandarinathFalcon2024",
    benchmark: "FALCON",
    source: dandi("000954"),
  },
  {
    id: "karpowicz_pandarinath_falcon_m1_2024",
    modality: "Spiking",
    cls: "KarpowiczPandarinathFalcon2024",
    benchmark: "FALCON",
    source: dandi("000941"),
  },
  {
    id: "karpowicz_pandarinath_falcon_m2_2024",
    modality: "Spiking",
    cls: "KarpowiczPandarinathFalcon2024",
    benchmark: "FALCON",
    source: dandi("000953"),
  },
  {
    id: "allen_visual_coding_ophys_2016",
    modality: "Calcium imaging",
    cls: "AllenVisualCodingOphys2016",
    source: {
      label: "Allen Brain Observatory",
      href: "https://observatory.brain-map.org/visualcoding/",
    },
  },
  {
    id: "neuroprobe_2025",
    modality: "iEEG",
    cls: "Neuroprobe2025",
    benchmark: "Neuroprobe",
    source: { label: "braintreebank.dev", href: "https://braintreebank.dev" },
  },
  {
    id: "kochi_visualnaming_ds006914",
    modality: "iEEG",
    cls: "KochiVisualNamingDS006914",
    source: openneuro("ds006914"),
  },
  {
    id: "kemp_sleep_edf_2013",
    modality: "EEG",
    cls: "KempSleepEDF2013",
    source: {
      label: "PhysioNet",
      href: "https://www.physionet.org/content/sleep-edfx/1.0.0/",
    },
  },
  {
    id: "klinzing_sleep_ds005555",
    modality: "EEG",
    cls: "KlinzingSleepDS005555",
    source: openneuro("ds005555"),
  },
  {
    id: "shirazi_hbnr1_ds005505",
    modality: "EEG",
    cls: "ShiraziHBNR1DS005505",
    source: openneuro("ds005505"),
  },
];
