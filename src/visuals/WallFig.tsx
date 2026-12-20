import { useCallback, useRef } from "react";
import { WALL } from "../lib/world";
import { INK, hline, rgba, text } from "./draw";
import { Plot } from "./Plot";

const PITCH = 3; // px per recording: a 2px band and a 1px gap
const BAND = 2;
const HEAD = 46; // column header height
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

interface Layout {
  colX: number[];
  colW: number;
  top: number;
}

function layout(w: number): Layout {
  const gap = w < 480 ? 14 : 28;
  const colW = Math.floor((w - 2 * gap) / 3);
  return {
    colX: [0, colW + gap, 2 * (colW + gap)],
    colW,
    top: HEAD,
  };
}

/** One recording's band: a faint base and its spikes as 1px ticks. */
function band(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  ticks: Float32Array,
  strong: boolean,
) {
  const d = dpr();
  ctx.fillStyle = strong
    ? rgba(INK.irregular, 0.75)
    : rgba(INK.irregular, 0.13);
  ctx.fillRect(x, y, Math.round(w), strong ? BAND + 1 : BAND);
  ctx.fillStyle = strong ? INK.text : rgba(INK.irregular, 0.5);
  for (const f of ticks) {
    ctx.fillRect(Math.round((x + f * w) * d) / d, y, 1 / d, BAND);
  }
}

/** Station 4: NestedDataset's 168 recordings, grouped by dataset. */
export function WallFig() {
  // The wall itself is drawn once per size into an offscreen canvas.
  const cache = useRef<{ key: string; canvas: HTMLCanvasElement } | null>(null);

  const draw = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, h: number, t: number) => {
      const groups = WALL();
      const narrow = w < 480;
      const L = layout(w);
      const d = dpr();
      const key = `${w}x${h}@${d}`;
      if (cache.current?.key !== key) {
        const c = document.createElement("canvas");
        c.width = Math.round(w * d);
        c.height = Math.round(h * d);
        const o = c.getContext("2d")!;
        o.setTransform(d, 0, 0, d, 0, 0);
        groups.forEach((g, gi) => {
          const x = L.colX[gi];
          text(o, `"${g.name}"`, x, 14, INK.text, 12, "left", 500);
          text(o, String(g.count), x + L.colW, 14, INK.text, 12, "right");
          if (!narrow) text(o, g.cls, x, 30, INK.muted, 10.5);
          else text(o, "recordings", x, 30, INK.muted, 10.5);
          hline(o, x, x + L.colW, L.top - 8, INK.hairStrong);
          g.recordings.forEach((r, i) => {
            band(o, x, L.top + i * PITCH, r.length * L.colW, r.ticks, false);
          });
        });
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
      const x = L.colX[pick.g];
      const y = L.top + pick.index * PITCH;
      ctx.globalAlpha = fade;
      ctx.fillStyle = INK.bg;
      ctx.fillRect(x, y, L.colW, BAND + 1);
      band(ctx, x, y, r.length * L.colW, r.ticks, true);
      ctx.fillStyle = INK.text;
      ctx.fillRect(x - 7, y, 4, BAND);
      ctx.globalAlpha = 1;

      const bottom = L.top + groups[2].count * PITCH;
      const ry = bottom + 34;
      ctx.font = "600 12px 'IBM Plex Mono'";
      const name = `"${g.name}/`;
      const nw = ctx.measureText(name).width;
      if (!narrow) text(ctx, "recording_id", 0, ry, INK.muted, 11);
      const lx = narrow ? 0 : 104;
      const ly = narrow ? ry : ry;
      text(
        ctx,
        name,
        lx,
        ly,
        rgba(INK.text, 0.3 + 0.7 * fade),
        12,
        "left",
        600,
      );
      text(
        ctx,
        `${pick.id}"`,
        lx + nw,
        ly,
        rgba(INK.text, (0.3 + 0.7 * fade) * 0.85),
        12,
      );
      text(
        ctx,
        narrow
          ? "Each band is one recording file."
          : "Each band is one recording file (lengths are illustrative).",
        0,
        ry + 22,
        INK.muted,
        11,
      );
    },
    [],
  );

  const total = HEAD + WALL()[2].count * PITCH + 66;
  return (
    <Plot
      height={total}
      draw={draw}
      staticTime={0.6}
      label="The 168 recordings of the nested dataset as thin bands in three columns: churchland (10), odoherty (47) and perich (111). One recording at a time is highlighted with its namespaced id, such as perich/c_20131003_center_out_reaching."
    />
  );
}
