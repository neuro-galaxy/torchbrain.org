// Figure 5: NestedDataset. Four public datasets (three modalities) sit inside
// one NestedDataset, each as a lane of recordings with ragged lengths. One
// sampler draws equal-duration windows across all of them, and every window
// joins the same batch under its nested id, "<dataset_name>/<recording_id>".

import { memo, useMemo, useRef, useState } from "react";
import {
  BOX,
  INK,
  MUTE,
  TRACE,
  TYPES,
  WINDOW_TINT,
  type TypeKey,
} from "../lib/colors";
import { PERICH_SESSIONS } from "../lib/content";
import {
  useAnimationFrame,
  useElementWidth,
  useShouldAnimate,
} from "../lib/hooks";
import { hash2, mulberry32, uniform, valueNoise } from "../lib/random";
import { MONO, SANS, crisp, ease, lerp, type Box } from "./draw";

type Kind = "spikes" | "calcium" | "eeg";

interface Group {
  name: string; // the key in NestedDataset({...})
  cls: string;
  modality: string;
  count: string;
  type: TypeKey;
  kind: Kind;
  ids: string[];
}

// Real recording ids and documented counts:
// - Perich: ids from content.ts; 111 sessions (PerichMillerPopulation2018 docstring).
// - Vollan-Moser: ids from RECORDING_IDS in VollanMoserAlternating2025; 51 sessions.
// - Allen: ids from the pipeline's session_ids.txt, which lists 1,334 sessions
//   (the pipeline may skip a few at processing time, hence "listed").
// - Kemp: Sleep-EDF file stems, as the pipeline names them; 197 recordings
//   (KempSleepEDF2013 docstring).
const GROUPS: Group[] = [
  {
    name: "perich",
    cls: "PerichMillerPopulation2018",
    modality: "spiking, macaque M1/PMd",
    count: "111 recordings",
    type: "irregular",
    kind: "spikes",
    ids: [0, 13, 27, 41, 58, 77].map((i) => PERICH_SESSIONS[i]),
  },
  {
    name: "vollan",
    cls: "VollanMoserAlternating2025",
    modality: "spiking, Neuropixels",
    count: "51 recordings",
    type: "irregular",
    kind: "spikes",
    ids: [
      "of_24365_2",
      "lt_26648_1",
      "of_25843_5",
      "sleep_25691_1",
      "ww_25691_1",
      "mmaze_29502_1",
    ],
  },
  {
    name: "allen",
    cls: "AllenVisualCodingOphys2016",
    modality: "calcium imaging",
    count: "1,334 sessions listed",
    type: "regular",
    kind: "calcium",
    ids: [
      "501574836",
      "501729039",
      "502254330",
      "507691735",
      "531342486",
      "556919719",
    ],
  },
  {
    name: "kemp",
    cls: "KempSleepEDF2013",
    modality: "EEG, sleep",
    count: "197 recordings",
    type: "regular",
    kind: "eeg",
    ids: [
      "SC4001E0-PSG",
      "SC4002E0-PSG",
      "SC4011E0-PSG",
      "SC4022E0-PSG",
      "SC4031E0-PSG",
      "SC4041E0-PSG",
    ],
  },
];

const SHOWN = 5; // recordings drawn per dataset
const PICK_EVERY = 0.75;
const LEAD = 0.35; // window shows before its crop leaves
const TRAVEL = 1.1;
const HOLD = 2.0;
const FADE = 0.5;
const cycleOf = (batch: number) =>
  batch * PICK_EVERY + LEAD + TRAVEL + HOLD + FADE;

interface Rec {
  g: number;
  i: number;
  id: string;
  len: number; // fraction of the lane's band area
  seed: number;
}

/** Texture of a recording between u0 and u1 (fractions of its length). */
function texture(
  kind: Kind,
  seed: number,
  u0: number,
  u1: number,
  box: Box,
  len: number,
  rows = 3,
): string {
  if (kind === "spikes") {
    // Events on a fixed grid of small bins, so a crop shows the same spikes.
    const bins = 300;
    let d = "";
    const b0 = Math.floor(u0 * len * bins);
    const b1 = Math.ceil(u1 * len * bins);
    const rh = box.h / rows;
    for (let b = b0; b < b1; b++) {
      for (let r = 0; r < rows; r++) {
        const rate = 0.1 + 0.32 * Math.max(0, valueNoise(b / 35, seed + r * 7));
        if (hash2(seed + r * 101, b) > rate) continue;
        const t = (b + hash2(b, seed + r)) / (len * bins);
        if (t < u0 || t >= u1) continue;
        const x = crisp(box.x + ((t - u0) / (u1 - u0)) * box.w);
        d += `M${x} ${(box.y + r * rh + 0.5).toFixed(1)}v${(rh - 1).toFixed(1)}`;
      }
    }
    return d;
  }
  const n = Math.max(2, Math.round(box.w / 1.5));
  let d = "";
  for (let k = 0; k <= n; k++) {
    const u = u0 + ((u1 - u0) * k) / n;
    const t = u * len;
    let v: number;
    if (kind === "calcium") {
      const a = Math.max(0, valueNoise(t * 34, seed));
      v = Math.min(
        1,
        Math.pow(a, 2.2) * 1.7 + 0.05 + 0.03 * valueNoise(t * 500, seed + 1),
      );
    } else {
      v =
        0.5 +
        0.3 * valueNoise(t * 70, seed) +
        0.17 * valueNoise(t * 330, seed + 2);
    }
    const x = box.x + (k / n) * box.w;
    const y = box.y + box.h - v * box.h;
    d += `${k ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return d;
}

/* -------------------------------------------------------------------------- */
/* Layout                                                                     */
/* -------------------------------------------------------------------------- */

interface Geometry {
  narrow: boolean;
  width: number;
  height: number;
  outer: Box; // the NestedDataset box
  lanes: { lane: Box; bands: Box }[];
  bandH: number;
  bandGap: number;
  win: number; // window width in px (equal duration everywhere)
  sampler: Box;
  arrow: { from: [number, number]; to: [number, number] };
  batch: Box;
  rowTop: number;
  rowH: number;
  batchSize: number; // rows in the batch: 12 wide, 8 on phones
  thumb: { w: number; h: number };
}

function geometry(W: number): Geometry {
  const narrow = W < 1100;
  const bandH = narrow ? 9 : 10;
  const bandGap = narrow ? 4 : 5;
  const bandsH = SHOWN * bandH + (SHOWN - 1) * bandGap;
  if (!narrow) {
    const outerW = Math.round(W * 0.5);
    const batchW = Math.max(380, W - outerW - 170);
    const midX = outerW;
    const midW = W - outerW - batchW;
    const pad = 14;
    const labelW = 196;
    const laneH = bandsH + 22;
    let y = 54;
    const lanes = GROUPS.map(() => {
      const lane = { x: pad, y, w: outerW - 2 * pad, h: laneH };
      y += laneH + 8;
      return {
        lane,
        bands: {
          x: pad + labelW,
          y: lane.y + 11,
          w: lane.w - labelW - 14,
          h: bandsH,
        },
      };
    });
    const height = y - 8 + pad + 2;
    const cy = height / 2;
    return {
      narrow,
      width: W,
      height,
      outer: { x: 1, y: 1, w: outerW - 2, h: height - 2 },
      lanes,
      bandH,
      bandGap,
      win: 22,
      sampler: { x: midX + (midW - 112) / 2, y: 20, w: 112, h: 44 },
      arrow: { from: [outerW + 12, cy], to: [W - batchW - 12, cy] },
      batch: { x: W - batchW + 1, y: 1, w: batchW - 2, h: height - 2 },
      rowTop: 58,
      rowH: (height - 58 - 12) / 12,
      batchSize: 12,
      thumb: { w: 76, h: 22 },
    };
  }
  // Narrow: the dataset box, then the sampler, then the batch, top to bottom.
  const pad = 10;
  const laneH = 34 + bandsH + 10;
  let y = 46;
  const lanes = GROUPS.map(() => {
    const lane = { x: pad, y, w: W - 2 * pad, h: laneH };
    y += laneH + 7;
    return {
      lane,
      bands: { x: pad + 10, y: lane.y + 36, w: lane.w - 20, h: bandsH },
    };
  });
  const outerH = y - 7 + pad + 2;
  const sampler = { x: 16, y: outerH + 26, w: 104, h: 40 };
  const batchY = outerH + 96;
  const rowH = 30;
  const batchH = 52 + 8 * rowH + 8;
  return {
    narrow,
    width: W,
    height: batchY + batchH + 2,
    outer: { x: 1, y: 1, w: W - 2, h: outerH - 2 },
    lanes,
    bandH,
    bandGap,
    win: 16,
    sampler,
    arrow: { from: [W - 34, outerH + 8], to: [W - 34, batchY - 6] },
    batch: { x: 1, y: batchY, w: W - 2, h: batchH },
    rowTop: batchY + 52,
    batchSize: 8,
    rowH,
    thumb: { w: 58, h: 18 },
  };
}

function bandBox(G: Geometry, r: Rec): Box {
  const { bands } = G.lanes[r.g];
  return {
    x: bands.x,
    y: bands.y + r.i * (G.bandH + G.bandGap),
    w: bands.w * r.len,
    h: G.bandH,
  };
}

/* -------------------------------------------------------------------------- */
/* Static parts                                                               */
/* -------------------------------------------------------------------------- */

const DatasetBox = memo(function DatasetBox({
  G,
  recs,
}: {
  G: Geometry;
  recs: Rec[][];
}) {
  const { outer } = G;
  return (
    <g>
      <rect
        x={outer.x}
        y={outer.y}
        width={outer.w}
        height={outer.h}
        rx={14}
        fill={BOX}
        stroke={INK}
        strokeWidth={2}
      />
      <text
        x={outer.x + (G.narrow ? 11 : 15)}
        y={G.narrow ? 30 : 36}
        fontFamily={MONO}
        fontSize={G.narrow ? 18 : 22}
        fontWeight={700}
        fill={INK}
      >
        NestedDataset
        <tspan
          dx={12}
          fontFamily={SANS}
          fontSize={G.narrow ? 12 : 13.5}
          fontWeight={400}
          fill={MUTE}
        >
          {G.narrow
            ? "four datasets, one Dataset"
            : "four public datasets behind one Dataset"}
        </tspan>
      </text>
      {GROUPS.map((gr, g) => {
        const { lane } = G.lanes[g];
        const colors = TYPES[gr.type];
        return (
          <g key={gr.name}>
            <rect
              x={lane.x + 0.75}
              y={lane.y + 0.75}
              width={lane.w - 1.5}
              height={lane.h - 1.5}
              rx={6}
              fill={colors.fill}
              stroke={INK}
              strokeWidth={1.5}
            />
            {G.narrow ? (
              <g>
                <text
                  x={lane.x + 10}
                  y={lane.y + 16}
                  fontFamily={MONO}
                  fontSize={12.5}
                  fontWeight={700}
                  fill={INK}
                >
                  "{gr.name}"
                  <tspan
                    dx={8}
                    fontFamily={SANS}
                    fontSize={11.5}
                    fontWeight={400}
                    fill={MUTE}
                  >
                    {gr.modality} · {gr.count}
                  </tspan>
                </text>
                <text
                  x={lane.x + 10}
                  y={lane.y + 30}
                  fontFamily={MONO}
                  fontSize={10.5}
                  fill={colors.ink}
                >
                  {gr.cls}
                </text>
              </g>
            ) : (
              <g>
                <text
                  x={lane.x + 14}
                  y={lane.y + 22}
                  fontFamily={MONO}
                  fontSize={14}
                  fontWeight={700}
                  fill={INK}
                >
                  "{gr.name}"
                </text>
                <text
                  x={lane.x + 14}
                  y={lane.y + 38}
                  fontFamily={MONO}
                  fontSize={10.5}
                  fill={colors.ink}
                >
                  {gr.cls}
                </text>
                <text
                  x={lane.x + 14}
                  y={lane.y + 54}
                  fontFamily={SANS}
                  fontSize={11.5}
                  fill={MUTE}
                >
                  {gr.modality}
                </text>
                <text
                  x={lane.x + 14}
                  y={lane.y + 69}
                  fontFamily={SANS}
                  fontSize={11.5}
                  fill={MUTE}
                >
                  {gr.count}
                </text>
              </g>
            )}
            {recs[g].map((r) => {
              const b = bandBox(G, r);
              return (
                <g key={r.id}>
                  <rect
                    x={b.x + 0.5}
                    y={b.y + 0.5}
                    width={b.w - 1}
                    height={b.h - 1}
                    rx={2}
                    fill="#fff"
                    fillOpacity={0.75}
                    stroke={INK}
                    strokeWidth={0.9}
                  />
                  <path
                    d={texture(
                      gr.kind,
                      r.seed,
                      0,
                      1,
                      { x: b.x + 2, y: b.y + 1.5, w: b.w - 4, h: b.h - 3 },
                      r.len,
                    )}
                    fill="none"
                    stroke={gr.kind === "spikes" ? INK : TRACE}
                    strokeWidth={gr.kind === "spikes" ? 1 : 0.9}
                    strokeOpacity={0.8}
                    shapeRendering={
                      gr.kind === "spikes" ? "crispEdges" : undefined
                    }
                  />
                </g>
              );
            })}
          </g>
        );
      })}
    </g>
  );
});

const Frames = memo(function Frames({ G }: { G: Geometry }) {
  const { sampler, arrow, batch } = G;
  const [x0, y0] = arrow.from;
  const [x1, y1] = arrow.to;
  const vertical = x0 === x1;
  return (
    <g>
      {/* the sampler */}
      <rect
        x={sampler.x}
        y={sampler.y}
        width={sampler.w}
        height={sampler.h}
        rx={7}
        fill={TYPES.irregular.fill}
        stroke={INK}
        strokeWidth={2}
      />
      <text
        x={sampler.x + sampler.w / 2}
        y={sampler.y + sampler.h / 2 + 6}
        textAnchor="middle"
        fontFamily={MONO}
        fontSize={G.narrow ? 15 : 17}
        fontWeight={700}
        fill={INK}
      >
        Sampler
      </text>
      {G.narrow ? (
        <g fontFamily={MONO} fontSize={10.5} fill={MUTE}>
          <text x={sampler.x + sampler.w + 10} y={sampler.y + 16}>
            RandomFixedWindowSampler
          </text>
          <text x={sampler.x + sampler.w + 10} y={sampler.y + 31}>
            window_length=1.0
          </text>
        </g>
      ) : (
        <g fontFamily={MONO} fontSize={10.5} fill={MUTE} textAnchor="middle">
          <text x={sampler.x + sampler.w / 2} y={sampler.y + sampler.h + 17}>
            RandomFixedWindowSampler
          </text>
          <text x={sampler.x + sampler.w / 2} y={sampler.y + sampler.h + 31}>
            window_length=1.0
          </text>
        </g>
      )}

      {/* windows leave the dataset as samples */}
      <path
        d={
          vertical
            ? `M${crisp(x0)} ${y0}V${y1 - 8}`
            : `M${x0} ${crisp(y0)}H${x1 - 8}`
        }
        stroke={INK}
        strokeWidth={1.8}
      />
      <path
        d={
          vertical
            ? `M${crisp(x1)} ${y1}l-4.5 -9h9z`
            : `M${x1} ${crisp(y1)}l-9 -4.5v9z`
        }
        fill={INK}
      />
      {!vertical && (
        <text
          x={(x0 + x1) / 2}
          y={y0 - 10}
          textAnchor="middle"
          fontFamily={SANS}
          fontSize={12}
          fill={MUTE}
        >
          samples
        </text>
      )}

      {/* the batch */}
      <rect
        x={batch.x}
        y={batch.y}
        width={batch.w}
        height={batch.h}
        rx={14}
        fill={BOX}
        stroke={INK}
        strokeWidth={2}
      />
      <text
        x={batch.x + (G.narrow ? 11 : 15)}
        y={batch.y + (G.narrow ? 29 : 36)}
        fontFamily={MONO}
        fontSize={G.narrow ? 18 : 22}
        fontWeight={700}
        fill={INK}
      >
        batch
        <tspan
          dx={12}
          fontFamily={SANS}
          fontSize={G.narrow ? 12 : 13.5}
          fontWeight={400}
          fill={MUTE}
        >
          from one DataLoader
        </tspan>
      </text>
    </g>
  );
});

/* -------------------------------------------------------------------------- */

interface Pick {
  rec: Rec;
  u0: number;
  u1: number;
}

function NestedFigure() {
  const [sizeRef, width] = useElementWidth<HTMLDivElement>();
  const [viewRef, animate, reduced] = useShouldAnimate<HTMLDivElement>({
    threshold: 0.15,
  });
  const time = useRef(4.6);
  const [t, setT] = useState(4.6);
  useAnimationFrame((dt) => {
    time.current += dt;
    setT(time.current);
  }, animate);

  const G = useMemo(() => (width > 0 ? geometry(width) : null), [width]);

  // Recordings: ragged lengths, fixed for the page.
  const recs: Rec[][] = useMemo(() => {
    const rng = mulberry32(31);
    return GROUPS.map((gr, g) =>
      gr.ids.slice(0, SHOWN).map((id, i) => ({
        g,
        i,
        id,
        len: uniform(rng, 0.38, 1),
        seed: 1000 * (g + 1) + i,
      })),
    );
  }, []);

  const BATCH = G?.batchSize ?? 8;
  const CYCLE = cycleOf(BATCH);
  const cycle = Math.floor(t / CYCLE);
  const ct = reduced ? CYCLE - HOLD - FADE + 0.2 : t - cycle * CYCLE;

  // This batch's picks: equal-duration windows on recordings from every
  // dataset (a fresh draw per batch, kept only if it touches every dataset).
  const picks: Pick[] = useMemo(() => {
    if (!G) return [];
    for (let attempt = 0; ; attempt++) {
      const rng = mulberry32(77 + cycle * 101 + attempt * 7919);
      const out: Pick[] = [];
      for (let j = 0; j < BATCH; j++) {
        const g = Math.floor(rng() * GROUPS.length);
        const r = recs[g][Math.floor(rng() * SHOWN)];
        const span = G.lanes[g].bands.w * r.len;
        const wFrac = G.win / span;
        const u0 = uniform(rng, 0.02, Math.max(0.03, 1 - wFrac - 0.02));
        out.push({ rec: r, u0, u1: u0 + wFrac });
      }
      if (
        new Set(out.map((p) => p.rec.g)).size === GROUPS.length ||
        attempt > 40
      )
        return out;
    }
  }, [G, recs, cycle, BATCH]);

  if (!G) {
    return (
      <div ref={viewRef}>
        <div ref={sizeRef} className="w-full" />
      </div>
    );
  }

  const fade = ct > CYCLE - FADE ? 1 - (ct - (CYCLE - FADE)) / FADE : 1;
  const { sampler } = G;
  const samplerPort: [number, number] = G.narrow
    ? [sampler.x + sampler.w / 2, sampler.y]
    : [sampler.x, sampler.y + sampler.h / 2];

  const rowBox = (j: number): Box => ({
    x: G.batch.x + (G.narrow ? 11 : 15),
    y: G.rowTop + j * G.rowH + (G.rowH - G.thumb.h) / 2 - 4,
    w: G.thumb.w,
    h: G.thumb.h,
  });

  return (
    <div ref={viewRef}>
      <div ref={sizeRef} className="w-full">
        <svg
          width={G.width}
          height={G.height}
          viewBox={`0 0 ${G.width} ${G.height}`}
          className="block"
          role="img"
          aria-label="A NestedDataset holding four public datasets: perich (spiking, 111 recordings), vollan (spiking, 51 recordings), allen (calcium imaging) and kemp (EEG, 197 recordings), each drawn as recordings of different lengths. One sampler draws equal-length windows across all of them, and each window joins one batch, listed with its crop and its nested id such as perich/c_20131003_center_out_reaching."
        >
          <DatasetBox G={G} recs={recs} />
          <Frames G={G} />

          <g style={{ opacity: fade }}>
            {picks.map((p, j) => {
              const start = j * PICK_EVERY;
              if (ct < start) return null;
              const gr = GROUPS[p.rec.g];
              const bb = bandBox(G, p.rec);
              const wb: Box = {
                x: bb.x + p.u0 * bb.w,
                y: bb.y - 3,
                w: (p.u1 - p.u0) * bb.w,
                h: bb.h + 6,
              };
              const rb = rowBox(j);
              const since = ct - start;
              const u = ease((since - LEAD) / TRAVEL);
              const arrived = since >= LEAD + TRAVEL;
              const pointer = reduced
                ? 0
                : Math.max(0, 1 - since / (LEAD + TRAVEL));
              // The window travels out of the dataset box along the
              // "samples" arrow, then into its row: never across a panel.
              const pts: [number, number][] = [
                [wb.x + wb.w / 2, wb.y + wb.h / 2],
                G.arrow.from,
                G.arrow.to,
                [rb.x + rb.w / 2, rb.y + rb.h / 2],
              ];
              const lens = pts
                .slice(1)
                .map((q, k) => Math.hypot(q[0] - pts[k][0], q[1] - pts[k][1]));
              const total = lens[0] + lens[1] + lens[2];
              let d = u * total;
              let seg = 0;
              while (seg < 2 && d > lens[seg]) d -= lens[seg++];
              const f = lens[seg] ? Math.min(1, d / lens[seg]) : 1;
              const cx = lerp(pts[seg][0], pts[seg + 1][0], f);
              const cy = lerp(pts[seg][1], pts[seg + 1][1], f);
              const grow = seg === 2 ? f : 0;
              const gw = lerp(wb.w, rb.w, grow);
              const gh = lerp(wb.h, rb.h, grow);
              const glyph: Box = {
                x: cx - gw / 2,
                y: cy - gh / 2,
                w: gw,
                h: gh,
              };
              const colors = TYPES[gr.type];
              return (
                <g key={j}>
                  {/* the sampler points at the window it draws */}
                  {pointer > 0 && (
                    <path
                      d={`M${samplerPort[0]} ${samplerPort[1]}L${wb.x + wb.w / 2} ${G.narrow ? wb.y + wb.h : wb.y + wb.h / 2}`}
                      stroke={INK}
                      strokeWidth={1}
                      strokeDasharray="2 3"
                      style={{ opacity: pointer * 0.7 }}
                    />
                  )}
                  {/* the window on its recording */}
                  <rect
                    className={reduced ? undefined : "grow-y"}
                    x={wb.x}
                    y={wb.y}
                    width={wb.w}
                    height={wb.h}
                    rx={1.5}
                    fill={WINDOW_TINT}
                    fillOpacity={0.6}
                    stroke={INK}
                    strokeWidth={1.2}
                    strokeDasharray="3 2"
                    style={{ mixBlendMode: "multiply" }}
                  />
                  {!arrived && since >= LEAD && (
                    <rect
                      x={glyph.x}
                      y={glyph.y}
                      width={glyph.w}
                      height={glyph.h}
                      rx={2}
                      fill={WINDOW_TINT}
                      fillOpacity={0.85}
                      stroke={INK}
                      strokeWidth={1.2}
                      strokeDasharray="3 2"
                    />
                  )}
                  {arrived && (
                    <g>
                      <rect
                        x={rb.x + 0.75}
                        y={rb.y + 0.75}
                        width={rb.w - 1.5}
                        height={rb.h - 1.5}
                        rx={3}
                        fill={colors.fill}
                        stroke={INK}
                        strokeWidth={1.2}
                      />
                      <path
                        d={texture(
                          gr.kind,
                          p.rec.seed,
                          p.u0,
                          p.u1,
                          {
                            x: rb.x + 3,
                            y: rb.y + 3,
                            w: rb.w - 6,
                            h: rb.h - 6,
                          },
                          p.rec.len,
                        )}
                        fill="none"
                        stroke={gr.kind === "spikes" ? INK : TRACE}
                        strokeWidth={gr.kind === "spikes" ? 1 : 1.2}
                        shapeRendering={
                          gr.kind === "spikes" ? "crispEdges" : undefined
                        }
                      />
                      <text
                        x={rb.x + rb.w + 10}
                        y={rb.y + rb.h / 2 + 4}
                        fontFamily={MONO}
                        fontSize={G.narrow ? 10 : 10.5}
                        fill={INK}
                      >
                        <tspan fill={MUTE}>"</tspan>
                        <tspan fontWeight={700}>{gr.name}/</tspan>
                        {p.rec.id}
                        <tspan fill={MUTE}>"</tspan>
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </g>
        </svg>
      </div>
    </div>
  );
}

export default NestedFigure;
