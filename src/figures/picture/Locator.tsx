// A miniature of the first screen's picture, drawn by the same code at small
// scale, with one part outlined and the rest dimmed: an atlas inset that says
// which part of the picture a section opens up.

import { useEffect, useRef } from "react";
import { INK } from "../../lib/colors";
import { mulberry32 } from "../../lib/random";
import {
  BATCH,
  computeGeo,
  drawFrame,
  drawStatic,
  newSim,
  type Box,
  type Geo,
  type Sample,
  type Sim,
} from "./model";

export type Part = "recording" | "window" | "sampler" | "batch";

// The picture as drawn on a 1440-wide screen.
const REF_W = 1136;
const REF_H = 500;
const M = 4; // room for outlines at the edges

/** A still: a few windows open on the wall and a full batch. */
function stillSim(g: Geo): Sim {
  const sim = newSim();
  sim.t = 10;
  const rng = mulberry32(5);
  const windowAt = (band: number, frac: number): Sample => ({
    band,
    x: Math.round((g.bands[band].w - g.winW - 4) * frac) + 2,
    cell: -1,
    t0: sim.t - 0.6,
    batch: 0,
  });
  const nb = g.lanes[0].bands.length;
  sim.live = [
    windowAt(0, 0.28),
    windowAt(nb + 2, 0.62),
    windowAt(2 * nb + 1, 0.18),
    windowAt(3 * nb, 0.47),
    windowAt(4 * nb + 1, 0.74),
    windowAt(nb, 0.9),
  ];
  sim.cells = Array.from({ length: BATCH }, (_, k) => ({
    band: Math.floor(rng() * g.bands.length),
    x: 0,
    cell: k,
    t0: 0,
    batch: 0,
  }));
  for (const c of sim.cells) {
    if (c) c.x = Math.round(rng() * (g.bands[c.band].w - g.winW - 4)) + 2;
  }
  return sim;
}

function regions(g: Geo, sim: Sim, part: Part): Box[] {
  const pad = (b: Box, p: number): Box => ({
    x: b.x - p,
    y: b.y - p,
    w: b.w + 2 * p,
    h: b.h + 2 * p,
  });
  if (part === "recording") return [pad(g.bands[0], 5)];
  if (part === "window") {
    const s = sim.live[0];
    const b = g.bands[s.band];
    return [pad({ x: b.x + s.x, y: b.y - 3, w: g.winW, h: b.h + 6 }, 5)];
  }
  if (part === "sampler") {
    const lanes = g.lanes;
    const top = lanes[0].box;
    const last = lanes[lanes.length - 1].box;
    const bandsX = top.x + (g.bands[0].x - top.x) - 6;
    return [
      {
        x: bandsX,
        y: top.y + 2,
        w: top.x + top.w - bandsX - 4,
        h: last.y + last.h - top.y - 4,
      },
      pad(g.sampler, 5),
    ];
  }
  return [
    pad(
      {
        x: g.batch.x,
        y: g.batch.y,
        w: g.batch.w,
        h: g.model.y + g.model.h - g.batch.y,
      },
      5,
    ),
  ];
}

function Locator({
  part,
  width = 280,
  className = "",
}: {
  part: Part;
  width?: number;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const s = (width - 2 * M) / REF_W;
  const height = Math.round(REF_H * s) + 2 * M;

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let cancelled = false;
    document.fonts.ready.then(() => {
      if (cancelled) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const g = computeGeo(REF_W, REF_H);
      const sim = stillSim(g);
      ctx.setTransform(dpr * s, 0, 0, dpr * s, dpr * M, dpr * M);
      drawStatic(ctx, g);
      drawFrame(ctx, g, sim, { flights: false, readouts: false });

      // Dim everything but the part, then outline it.
      const rs = regions(g, sim, part);
      ctx.setTransform(dpr, 0, 0, dpr, dpr * M, dpr * M);
      ctx.beginPath();
      ctx.rect(-M, -M, width, height);
      for (const r of rs) {
        ctx.roundRect(r.x * s, r.y * s, r.w * s, r.h * s, 3);
      }
      ctx.fillStyle = "rgba(255,255,255,0.62)";
      ctx.fill("evenodd");
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      for (const r of rs) {
        ctx.beginPath();
        ctx.roundRect(r.x * s, r.y * s, r.w * s, r.h * s, 3);
        ctx.stroke();
      }
    });
    return () => {
      cancelled = true;
    };
  }, [part, width, height, s]);

  return (
    <canvas
      ref={ref}
      aria-hidden
      className={`block ${className}`}
      style={{ width, height }}
    />
  );
}

export default Locator;
