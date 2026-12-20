// Colors as plain strings, for SVG drawing. They follow the paper's figures:
// one pastel lane fill per data type, a darker hue for its labels, and ink for
// the data itself. Keep in sync with the @theme block in src/index.css.

export const INK = "#111318";
export const MUTE = "#5d6470";
export const FAINT = "#8b919b";
export const RULE = "#e2e4e8";
export const WASH = "#f6f7f8";
export const BOX = "#f8f8f8"; // the figures' outer Data box

export interface TypeColor {
  fill: string; // pale lane fill
  ink: string; // label text
  line: string; // lane outline (and traces, for regular series)
}

export const TYPES = {
  irregular: { fill: "#fdf3d3", ink: "#a07400", line: "#111318" },
  regular: { fill: "#dde9f6", ink: "#2c64a0", line: "#111318" },
  interval: { fill: "#fbe0e1", ink: "#c23a32", line: "#111318" },
  arraydict: { fill: "#e5f3d9", ink: "#3b7f27", line: "#111318" },
} satisfies Record<string, TypeColor>;

export type TypeKey = keyof typeof TYPES;

/** Traces drawn inside a RegularTimeSeries lane. */
export const TRACE = "#2b4f78";
export const TRACE_2 = "#7d9bc0";

/** Trial boxes inside an Interval lane. */
export const TRIAL_FILL = "#f2a3a7";
export const TRIAL_LINE = "#cf3f38";

/** The dashed selection window and its warm tint. */
export const WINDOW_TINT = "#f8cf55";
export const WINDOW_TINT_ALPHA = 0.42;

/** Grayed-out data, for fields that have not been read. */
export const GHOST = "#c3c8cf";
export const GHOST_FILL = "#f0f1f3";

/** The logo's flame. */
export const FLAME = "#e4552b";
