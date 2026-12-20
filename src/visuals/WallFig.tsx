import { useCallback, useRef } from "react";
import { WALL } from "../lib/world";
import { INK, hline, rgba, text } from "./draw";
import { Plot } from "./Plot";
import { useCompact } from "./useCompact";

const STEP = 2.2; // seconds per highlighted recording

/** The order in which recordings get pointed at: alternate the datasets. */
function picks() {
  const groups = WALL();
  const out: { g: number; index: number; id: string }[] = [];
  const longest = Math.max(...groups.map((g) => g.known.length));
  for (let k = 0; k < longest; k++) {
    for (const g of [2, 1, 0]) {
      const known = groups[g].known[k];
      if (known) out.push({ g, ...known });
    }
  }
  return out;
}

function dpr() {
  return Math.min(2, window.devicePixelRatio || 1);
}

/** A run of recordings drawn as one column of bands. */
interface Block {
  g: number;
  from: number; // first recording index in the group
  to: number; // one past the last
  x: number;
  y: number;
  w: number;
}

interface Layout {
  pitch: number;
  band: number;
  blocks: Block[];
  heads: { g: number; x: number; y: number; w: number }[];
  readout: (g: number) => number; // baseline of the id readout
  height: number;
}

const HEAD = 44;

function layout(w: number, compact: boolean): Layout {
  const groups = WALL();
  if (w < 560) {
    // Phones: the three datasets stacked, each at full width.
    const pitch = 3;
    const band = 2;
    const blocks: Block[] = [];
    const heads: Layout["heads"] = [];
    const ends: number[] = [];
    let y = 0;
    groups.forEach((g, gi) => {
      heads.push({ g: gi, x: 0, y, w });
      blocks.push({ g: gi, from: 0, to: g.count, x: 0, y: y + HEAD, w });
      y += HEAD + g.count * pitch;
      ends.push(y);
      y += 40;
    });
    return {
      pitch,
      band,
      blocks,
      heads,
      readout: (g) => ends[g] + 22,
      height: y + 20,
    };
  }
  // Wider: four columns; perich's 111 recordings take two of them.
  const pitch = compact ? 4 : 5;
  const band = pitch - 1;
  const gap = 28;
  const colW = Math.floor((w - 3 * gap) / 4);
  const cx = (k: number) => k * (colW + gap);
  const half = Math.ceil(groups[2].count / 2);
  const blocks: Block[] = [
    { g: 0, from: 0, to: groups[0].count, x: cx(0), y: HEAD, w: colW },
    { g: 1, from: 0, to: groups[1].count, x: cx(1), y: HEAD, w: colW },
    { g: 2, from: 0, to: half, x: cx(2), y: HEAD, w: colW },
    { g: 2, from: half, to: groups[2].count, x: cx(3), y: HEAD, w: colW },
  ];
  const heads = [
    { g: 0, x: cx(0), y: 0, w: colW },
    { g: 1, x: cx(1), y: 0, w: colW },
    { g: 2, x: cx(2), y: 0, w: 2 * colW + gap },
  ];
  const bottom = HEAD + half * pitch;
  return {
    pitch,
    band,
    blocks,
    heads,
    readout: () => bottom + 34,
    height: bottom + 76,
  };
}

/** One recording's band: a faint base and its spikes as 1px ticks. */
function band(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  ticks: Float32Array,
  strong: boolean,
) {
  const d = dpr();
  ctx.fillStyle = strong ? rgba(INK.irregular, 0.8) : rgba(INK.irregular, 0.14);
  ctx.fillRect(x, y, Math.round(w), h);
  ctx.fillStyle = strong ? INK.text : rgba(INK.irregular, 0.6);
  for (const f of ticks) {
    ctx.fillRect(Math.round((x + f * w) * d) / d, y, 1 / d, h);
  }
}

function blockOf(L: Layout, g: number, index: number) {
  return L.blocks.find((b) => b.g === g && index >= b.from && index < b.to)!;
}

/** Station 4: NestedDataset's 168 recordings, grouped by dataset. */
export function WallFig() {
  const compact = useCompact();
  // The wall itself is drawn once per size into an offscreen canvas.
  const cache = useRef<{ key: string; canvas: HTMLCanvasElement } | null>(null);

  const draw = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, h: number, t: number) => {
      const groups = WALL();
      const L = layout(w, compact);
      const narrow = w < 560;
      const d = dpr();
      const key = `${w}x${h}@${d}`;
      if (cache.current?.key !== key) {
        const c = document.createElement("canvas");
        c.width = Math.round(w * d);
        c.height = Math.round(h * d);
        const o = c.getContext("2d")!;
        o.setTransform(d, 0, 0, d, 0, 0);
        for (const hd of L.heads) {
          const g = groups[hd.g];
          text(o, `"${g.name}"`, hd.x, hd.y + 14, INK.text, 12.5, "left", 500);
          text(o, `${g.count} sessions`, hd.x, hd.y + 30, INK.muted, 11);
          hline(o, hd.x, hd.x + hd.w, hd.y + HEAD - 7, INK.hairStrong);
        }
        for (const b of L.blocks) {
          const g = groups[b.g];
          for (let i = b.from; i < b.to; i++) {
            const r = g.recordings[i];
            const y = b.y + (i - b.from) * L.pitch;
            band(o, b.x, y, r.length * b.w, L.band, r.ticks, false);
          }
        }
        cache.current = { key, canvas: c };
      }
      ctx.drawImage(cache.current.canvas, 0, 0, w, h);

      // The highlighted recording, at full strength, and its nested id.
      const order = picks();
      const k = Math.floor(t / STEP) % order.length;
      const pick = order[k];
      const fade = Math.min(1, (t % STEP) / 0.3);
      const g = groups[pick.g];
      const r = g.recordings[pick.index];
      const b = blockOf(L, pick.g, pick.index);
      const y = b.y + (pick.index - b.from) * L.pitch;
      ctx.globalAlpha = fade;
      ctx.fillStyle = INK.bg;
      ctx.fillRect(b.x, y - 1, b.w, L.band + 2);
      band(ctx, b.x, y - 1, r.length * b.w, L.band + 2, r.ticks, true);
      ctx.globalAlpha = 1;

      const ry = L.readout(pick.g);
      ctx.font = "600 12px 'IBM Plex Mono'";
      const name = `"${g.name}/`;
      const nw = ctx.measureText(name).width;
      const lx = narrow ? 0 : 104;
      if (!narrow) text(ctx, "recording_id", 0, ry, INK.muted, 11);
      const a = 0.3 + 0.7 * fade;
      text(ctx, name, lx, ry, rgba(INK.text, a), 12, "left", 600);
      text(ctx, `${pick.id}"`, lx + nw, ry, rgba(INK.text, a * 0.85), 12);
    },
    [compact],
  );

  return (
    <Plot
      height={(w) => (w === 0 ? 400 : layout(w, compact).height)}
      draw={draw}
      staticTime={0.6}
      label="The 168 recordings of the nested dataset as bands: churchland (10 sessions), odoherty (47) and perich (111). One recording at a time is highlighted with its namespaced id, such as perich/c_20131003_center_out_reaching."
    />
  );
}
