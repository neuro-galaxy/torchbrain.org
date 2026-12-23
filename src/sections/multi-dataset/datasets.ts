// The datasets in the multi-dataset figure: real ones, with synthetic signals.

import { COLORS } from "../../lib/colors";

export interface DatasetInfo {
  key: "perich" | "vollan" | "allen" | "kochi" | "kemp";
  /** Its class in `torch_brain.datasets`. */
  cls: string;
  species: string;
  modality: string;
  /** Follows `modality` on wide screens only. */
  more?: string;
  color: string;
}

export const DATASETS: DatasetInfo[] = [
  {
    key: "perich",
    cls: "PerichMillerPopulation2018",
    species: "Monkey",
    modality: "spikes",
    color: COLORS.spikes,
  },
  {
    key: "vollan",
    cls: "VollanMoserAlternating2025",
    species: "Rat",
    modality: "spikes",
    color: COLORS.spikes,
  },
  {
    key: "allen",
    cls: "AllenVisualCodingOphys2016",
    species: "Mouse",
    modality: "calcium",
    more: " imaging",
    color: COLORS.calcium,
  },
  {
    key: "kochi",
    cls: "KochiVisualNamingDS006914",
    species: "Human",
    modality: "iEEG",
    color: COLORS.ieeg,
  },
  {
    key: "kemp",
    cls: "KempSleepEDF2013",
    species: "Human",
    modality: "EEG",
    color: COLORS.eeg,
  },
];
