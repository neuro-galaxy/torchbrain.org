// The batch, drawn as a pure function of time: it rests, a sweep writes the next
// batch over it, and then light falls on each dataset's windows in turn.

import { hash2, mulberry32, shuffle } from "../../lib/random";
import { DATASETS } from "./datasets";
import { drawWindow, type Box } from "./windows";

const HOLD = 2.5; // s, from the start to the sweep
const SWEEP = 3.2; // s
const SETTLE = 1; // s, from the sweep to the first turn
const TURN = 1.6; // s, per dataset
const FADE = 0.8; // s, from one turn to the next
const SWEEP_END = HOLD + SWEEP;
const TURNS_START = SWEEP_END + SETTLE;
const CYCLE = TURNS_START + DATASETS.length * TURN + FADE;

// Strength of a window: at rest, on its dataset's turn, and on another's.
const LEVEL = { rest: 0.86, lit: 1, dim: 0.48 };
const GROUND = { rest: 0.032, lit: 0.05 }; // white, behind each window

const smooth = (x: number) => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

/** The dataset whose turn it is at time `t`, or -1. */
export function turnAt(t: number): number {
  const i = Math.floor(((t % CYCLE) - TURNS_START) / TURN);
  return i >= 0 && i < DATASETS.length ? i : -1;
}

function levelsAt(t: number): number[] {
  const p = t % CYCLE;
  const on = DATASETS.map((_, i) => {
    const start = TURNS_START + i * TURN;
    return smooth((p - start) / FADE) - smooth((p - start - TURN) / FADE);
  });
  const any = on.reduce((a, b) => a + b, 0);
  return on.map(
    (v) =>
      LEVEL.rest +
      v * (LEVEL.lit - LEVEL.rest) -
      (any - v) * (LEVEL.rest - LEVEL.dim),
  );
}

/** Which dataset each window of batch `step` comes from. */
function mix(step: number, cols: number, rows: number): number[] {
  const n = cols * rows;
  const rng = mulberry32(step * 977 + 5);
  const k = DATASETS.length;
  const pool = Array.from({ length: n }, (_, i) =>
    i < 0.8 * n ? i % k : Math.floor(rng() * k),
  );
  // Of a few random orders, take the one with the fewest look-alike neighbors.
  let best = pool;
  let bestCost = Infinity;
  for (let trial = 0; trial < 300; trial++) {
    const order = shuffle([...pool], rng);
    let cost = 0;
    order.forEach((d, i) => {
      const next = [
        i % cols < cols - 1 ? order[i + 1] : undefined,
        order[i + cols],
      ];
      for (const e of next) {
        if (e === undefined) continue;
        if (e === d) cost += 2;
        else if (DATASETS[e].modality === DATASETS[d].modality) cost += 1;
      }
    });
    if (cost < bestCost) [best, bestCost] = [order, cost];
  }
  return best;
}

interface Batch {
  step: number;
  sources: number[];
  image: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  drawn: number; // windows drawn so far
}

export interface PlateLayout {
  cols: number;
  rows: number;
  gap: number;
  /** Space above and below a window's signals; in time, they fill it. */
  pad: number;
  /** Stroke width of the signals. */
  weight: number;
}

/** `width` is in CSS pixels, as is everything in the layout. */
export function createPlate(
  ctx: CanvasRenderingContext2D,
  width: number,
  { cols, rows, gap, pad, weight }: PlateLayout,
) {
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  const px = W / width;
  const n = cols * rows;
  // Edges are rounded, not sizes, so the grid ends exactly at `W` and `H`.
  const g = Math.round(gap * px);
  const edge = (i: number, count: number, size: number) =>
    Math.round((i * (size + g)) / count);
  const tiles: Box[] = Array.from({ length: n }, (_, i) => {
    const c = i % cols;
    const r = Math.floor(i / cols);
    const x = edge(c, cols, W);
    const y = edge(r, rows, H);
    return {
      x,
      y,
      w: edge(c + 1, cols, W) - g - x,
      h: edge(r + 1, rows, H) - g - y,
    };
  });

  const make = (step: number, image: HTMLCanvasElement): Batch => {
    const ctx = image.getContext("2d")!;
    ctx.clearRect(0, 0, W, H);
    return { step, sources: mix(step, cols, rows), image, ctx, drawn: 0 };
  };
  const drawMore = (b: Batch, upTo: number) => {
    for (; b.drawn < Math.min(n, upTo); b.drawn++) {
      const d = DATASETS[b.sources[b.drawn]];
      const seed = Math.floor(hash2(b.step, b.drawn) * 1e6);
      const tile = tiles[b.drawn];
      drawWindow(b.ctx, d.key, seed, tile, pad * px, d.color, px, weight);
    }
  };

  const [image, spare] = [0, 1].map(() => {
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    return canvas;
  });
  let now = make(0, image);
  let next = make(1, spare);

  return function draw(t: number) {
    const step = Math.floor((t - SWEEP_END) / CYCLE) + 1;
    if (now.step !== step) {
      const { image } = now;
      now = next.step === step ? next : make(step, next.image);
      next = make(step + 1, image);
    }
    drawMore(now, n);
    const p = t % CYCLE;
    const sweep = p < SWEEP_END ? p - HOLD : 0;
    drawMore(next, sweep > 0 ? n : next.drawn + 1);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const levels = levelsAt(t);
    ctx.fillStyle = "#fff";
    tiles.forEach(({ x, y, w, h }, i) => {
      const lit = Math.max(0, levels[now.sources[i]] - LEVEL.rest);
      ctx.globalAlpha =
        GROUND.rest +
        ((GROUND.lit - GROUND.rest) * lit) / (LEVEL.lit - LEVEL.rest);
      ctx.fillRect(x, y, w, h);
    });

    const blank = Math.min(14 * px, 0.02 * W); // ahead of the pen
    const trail = 0.34 * W; // behind it, where the ink settles
    const pen = sweep > 0 ? Math.round((sweep / SWEEP) * (W + trail)) : -blank;

    ctx.save();
    ctx.beginPath();
    ctx.rect(pen + blank, 0, W, H);
    ctx.clip();
    tiles.forEach(({ x, y, w, h }, i) => {
      ctx.globalAlpha = levels[now.sources[i]];
      ctx.drawImage(now.image, x, y, w, h, x, y, w, h);
    });
    ctx.restore();

    const strip = Math.round(6 * px);
    for (let x = 0; x < Math.min(pen, W); x += strip) {
      const w = Math.min(strip, pen - x, W - x);
      const fresh = 1 - smooth((pen - x) / trail);
      ctx.globalAlpha = LEVEL.rest + (LEVEL.lit - LEVEL.rest) * fresh;
      ctx.drawImage(next.image, x, 0, w, H, x, 0, w, H);
    }
    ctx.globalAlpha = 1;
  };
}
