import { useCallback } from "react";
import { WALL } from "../lib/world";
import { INK, rgba, snap, text } from "./draw";
import { Plot } from "./Plot";

const PITCH = 2; // px per recording
const GAP = 16; // px between datasets
const STEP = 2.2; // seconds per highlighted recording

/** The order in which recordings get pointed at: alternate the datasets. */
function picks() {
  const groups = WALL();
  const out: { g: number; index: number; id: string }[] = [];
  const longest = Math.max(...groups.map((g) => g.known.length));
  for (let k = 0; k < longest; k++) {
    for (const g of [2, 0, 1]) {
      const known = groups[g].known[k];
      if (known) out.push({ g, ...known });
    }
  }
  return out;
}

/** Station 4: NestedDataset's recordings, grouped by the datasets in train.py. */
export function WallFig() {
  const draw = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, _h: number, t: number) => {
      const groups = WALL();
      const narrow = w < 480;
      const labelW = narrow ? 132 : 150;
      const x0 = labelW;
      const x1 = w - 1;
      const order = picks();
      const k = Math.floor(t / STEP) % order.length;
      const pick = order[k];
      const fade = Math.min(1, (t % STEP) / 0.35);

      let y = 22;
      let pickY = 0;
      let pickEnd = 0;
      groups.forEach((g, gi) => {
        const gy = y;
        text(ctx, `"${g.name}"`, 0, gy + 9, INK.text, 12);
        text(ctx, String(g.count), labelW - 18, gy + 9, INK.muted, 11, "right");
        g.lengths.forEach((len, i) => {
          const yy = snap(gy + i * PITCH);
          const end = snap((x1 - x0) * len);
          if (pick.g === gi && pick.index === i) {
            pickY = yy;
            pickEnd = x0 + end;
            return;
          }
          ctx.fillStyle = rgba(INK.text, 0.34);
          ctx.fillRect(x0, yy, end, 1);
        });
        y += g.count * PITCH + GAP;
      });
      const wallEnd = y - GAP;

      // The picked recording, pointed at, with its id as the nested dataset
      // reports it: "<dataset_name>/<recording_id>".
      ctx.fillStyle = rgba(INK.text, 0.4 + 0.6 * fade);
      ctx.fillRect(x0, pickY - 0.5, pickEnd - x0, 2);
      ctx.fillRect(x0 - 12, pickY - 0.5, 8, 2);
      const name = `"${groups[pick.g].name}/`;
      const rest = `${pick.id}"`;
      ctx.font = "600 12px 'IBM Plex Mono'";
      const nw = ctx.measureText(name).width;
      ctx.font = "400 12px 'IBM Plex Mono'";
      const tw = nw + ctx.measureText(rest).width;
      let lx = pickEnd + 12;
      let ly = pickY + 4.5;
      if (lx + tw > x1) {
        lx = Math.max(6, x1 - tw);
        ly = pickY - 9;
      }
      ctx.fillStyle = INK.bg;
      ctx.fillRect(lx - 6, ly - 12, tw + 12, 17);
      const a = 0.3 + 0.7 * fade;
      text(ctx, name, lx, ly, rgba(INK.text, a), 12, "left", 600);
      text(ctx, rest, lx + nw, ly, rgba(INK.text, a * 0.85), 12);

      const total = groups.reduce((n, g) => n + g.count, 0);
      const caption = [
        `${total} recordings, one Dataset.`,
        "Each line is a recording, drawn to its length.",
      ];
      if (narrow) {
        caption.forEach((c, k) =>
          text(ctx, c, 0, wallEnd + 30 + k * 16, INK.muted, 11),
        );
      } else {
        text(ctx, caption.join(" "), 0, wallEnd + 30, INK.muted, 11);
      }
    },
    [],
  );

  const total = WALL().reduce((n, g) => n + g.count * PITCH, 0) + 2 * GAP;
  return (
    <Plot
      height={total + 22 + 56}
      draw={draw}
      staticTime={0.6}
      label="168 recordings drawn as lines of different lengths, grouped as churchland (10), odoherty (47) and perich (111). One recording at a time is pointed at, with its namespaced id such as perich/c_20131003_center_out_reaching."
    />
  );
}
