// Colors as plain strings, for canvas and SVG drawing. They follow the paper's
// figures: one pastel lane fill per data type, a darker hue for its labels,
// and ink for the data itself. Keep in sync with the @theme block in
// src/index.css.

export const INK = "#111318";
export const MUTE = "#5d6470";
export const FAINT = "#8b919b";
export const RULE = "#e2e4e8";
export const WASH = "#f6f7f8";
export const BOX = "#f8f8f8"; // the figures' outer box (Data, NestedDataset)

export interface TypeColor {
  fill: string; // pale lane fill
  ink: string; // label text
}

export const TYPES = {
  irregular: { fill: "#fdf3d3", ink: "#a07400" }, // IrregularTimeSeries
  regular: { fill: "#dde9f6", ink: "#2c64a0" }, // RegularTimeSeries
  interval: { fill: "#fbe0e1", ink: "#c23a32" }, // Interval
  arraydict: { fill: "#e5f3d9", ink: "#3b7f27" }, // ArrayDict
} satisfies Record<string, TypeColor>;

export type TypeKey = keyof typeof TYPES;

/** Spike ticks. */
export const TICK = "#111318";
/** Spike ticks on the multi-dataset wall, where many recordings share a screen. */
export const TICK_SOFT = "#4a4f58";

/** Traces drawn inside a RegularTimeSeries lane. */
export const TRACE = "#2b4f78";
export const TRACE_2 = "#7d9bc0";

/** Trial blocks inside an Interval lane. */
export const TRIAL_FILL = "#f2a3a7";
export const TRIAL_LINE = "#cf3f38";

/** The dashed selection window and its warm tint. */
export const WINDOW_TINT = "#f8cf55";
export const WINDOW_TINT_ALPHA = 0.42;

/** Grayed-out data, for fields that have not been read. */
export const GHOST = "#bfc4cb";
export const GHOST_FILL = "#f1f2f4";
export const GHOST_LINE = "#c9cdd3";

/** `collate` and the batch it builds. */
export const PINK = "#fbe0e1";
/** The model. */
export const GRAY_FILL = "#ececec";

/** The logo's flame, and the deeper tone used for links and the primary action. */
export const FLAME = "#e4552b";
export const ACCENT = "#c4431c";

/** `#rrggbb` to `rgba(r, g, b, alpha)`. */
export function withAlpha(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}
