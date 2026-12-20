// Shared drawing helpers and the page's color mapping, for canvas figures.
// Keep in sync with the variables at the top of src/pages/Landing.css.

export const INK = {
  bg: "#12110f",
  text: "#ebe6dc",
  text2: "#c4bdb1",
  muted: "#9d968a",
  faint: "#6a645b",
  hair: "rgba(235, 230, 220, 0.16)",
  hairStrong: "rgba(235, 230, 220, 0.32)",
  // torch_brain data types, as in the paper's figures
  irregular: "#e8b64c", // IrregularTimeSeries: spikes
  regular: "#6fa3d6", // RegularTimeSeries: LFP, EEG, calcium, behavior
  interval: "#df6f7d", // Interval: trials, splits
  arraydict: "#8fbd77", // ArrayDict: static tables
  accent: "#f68440", // the logo's flame
};

export const MONO = '"IBM Plex Mono", ui-monospace, monospace';

export function font(px: number, weight = 400) {
  return `${weight} ${px}px ${MONO}`;
}

export function rgba(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

function dpr() {
  return Math.min(2, window.devicePixelRatio || 1);
}

/** Snap a coordinate so a 1 device-pixel line lands on the pixel grid. */
export function crisp(x: number) {
  const d = dpr();
  return (Math.floor(x * d) + 0.5) / d;
}

/** Round to the device pixel grid (for rect edges). */
export function snap(x: number) {
  const d = dpr();
  return Math.round(x * d) / d;
}

/** A one device-pixel horizontal or vertical line. */
export function hline(
  ctx: CanvasRenderingContext2D,
  x0: number,
  x1: number,
  y: number,
  color: string,
) {
  ctx.fillStyle = color;
  const d = dpr();
  ctx.fillRect(snap(x0), Math.floor(y * d) / d, snap(x1) - snap(x0), 1 / d);
}

export function vline(
  ctx: CanvasRenderingContext2D,
  x: number,
  y0: number,
  y1: number,
  color: string,
) {
  ctx.fillStyle = color;
  const d = dpr();
  ctx.fillRect(Math.floor(x * d) / d, snap(y0), 1 / d, snap(y1) - snap(y0));
}

/** A crisp rectangle outline, 1 device pixel wide. */
export function strokeBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  dash?: number[],
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1 / dpr();
  if (dash) ctx.setLineDash(dash);
  ctx.strokeRect(
    crisp(x),
    crisp(y),
    snap(x + w) - snap(x),
    snap(y + h) - snap(y),
  );
  ctx.restore();
}

export function text(
  ctx: CanvasRenderingContext2D,
  s: string,
  x: number,
  y: number,
  color: string,
  px = 11,
  align: CanvasTextAlign = "left",
  weight = 400,
) {
  ctx.font = font(px, weight);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  ctx.fillText(s, x, y);
}

/** A time axis with ticks every `step` seconds, labelled in seconds. */
export function timeAxis(
  ctx: CanvasRenderingContext2D,
  x0: number,
  x1: number,
  y: number,
  t0: number,
  t1: number,
  step: number,
  opts: { decimals?: number; minor?: number } = {},
) {
  const { decimals = 0, minor } = opts;
  hline(ctx, x0, x1, y, INK.hairStrong);
  if (minor) {
    const m0 = Math.ceil(t0 / minor - 1e-9) * minor;
    for (let t = m0; t <= t1 + 1e-9; t += minor) {
      const x = x0 + ((t - t0) / (t1 - t0)) * (x1 - x0);
      vline(ctx, x, y, y + 2.5, INK.hair);
    }
  }
  ctx.font = font(10.5);
  const labels: { x: number; w: number; s: string }[] = [];
  const first = Math.ceil(t0 / step - 1e-9) * step;
  for (let t = first; t <= t1 + 1e-9; t += step) {
    const x = x0 + ((t - t0) / (t1 - t0)) * (x1 - x0);
    vline(ctx, x, y, y + 4, INK.hairStrong);
    labels.push({ x, w: 0, s: t.toFixed(decimals) });
  }
  if (!labels.length) return;
  // The last label carries the unit. Labels are centered on their tick, kept
  // inside [x0, x1], and skipped where they would collide with a neighbor.
  labels[labels.length - 1].s += " s";
  for (const l of labels) {
    l.w = ctx.measureText(l.s).width;
    l.x = Math.max(x0, Math.min(x1 - l.w, l.x - l.w / 2));
  }
  const last = labels[labels.length - 1];
  let end = -Infinity;
  for (const l of labels) {
    const isLast = l === last;
    if (!isLast && (l.x < end + 8 || l.x + l.w > last.x - 8)) continue;
    text(ctx, l.s, l.x, y + 16, INK.muted, 10.5);
    end = l.x + l.w;
  }
}

export function easeInOut(x: number) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}
