// Colors as plain strings, for canvas and SVG drawing.
// Keep in sync with the @theme block in src/index.css.

export const COLORS = {
  // torch_brain data types, as in the paper's figures
  irregular: "#edb54c", // IrregularTimeSeries: spikes, events
  regular: "#6aa6f8", // RegularTimeSeries: LFP, EEG, calcium, behavior
  interval: "#ef7d72", // Interval: trials, epochs
  arraydict: "#82c491", // ArrayDict: static tables
  // the logo's flame: links and the one primary action
  flame: "#f68440",
  ink: "#0d0d0e",
  panel: "#141416",
  // selection windows are neutral
  window: "#ffffff",
};

/** `#rrggbb` to `rgba(r, g, b, alpha)`. */
export function withAlpha(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}
