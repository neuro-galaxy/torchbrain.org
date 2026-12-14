// Colors as plain strings, for canvas and SVG drawing.
// Keep in sync with the @theme block in src/index.css.

export const COLORS = {
  // torch_brain data types
  data: "#fcd34d",
  irregular: "#bef264",
  regular: "#67e8f9",
  interval: "#f0abfc",
  // recording modalities
  spikes: "#bef264",
  calcium: "#5eead4",
  eeg: "#f9a8d4",
  ieeg: "#c4b5fd",
  emg: "#fdba74",
  behavior: "#7dd3fc",
  // the logo's flame
  flame: "#fb923c",
  ink: "#0e0e0e",
};

/** `#rrggbb` to `rgba(r, g, b, alpha)`. */
export function withAlpha(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}
