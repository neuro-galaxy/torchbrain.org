// Figure 5: NestedDataset. Recordings from three datasets (three labs, three
// modalities) sit side by side as strips of different lengths. One sampler
// picks windows across all of them, and each window joins the same batch
// under its nested id, "<dataset_name>/<recording_id>".

import { memo, useMemo, useRef, useState } from "react";
import { INK, MUTE, TYPES, WINDOW_TINT, type TypeKey } from "../lib/colors";
import { PERICH_SESSIONS } from "../lib/content";
import {
  useAnimationFrame,
  useElementWidth,
  useShouldAnimate,
} from "../lib/hooks";
import { hash2, mulberry32, uniform, valueNoise } from "../lib/random";
import { MONO, SANS, crisp, ease, lerp, type Box } from "./draw";

interface Group {
  name: string; // the key in NestedDataset({...})
  cls: string;
  modality: string;
  type: TypeKey;
  typeName: string;
  kind: "spikes" | "calcium" | "eeg";
  ids: string[];
  more: string;
}

// Real recording ids: Perich from content.ts, Allen from the pipeline's
// session_ids.txt, Kemp from the Sleep-EDF file names (the pipeline keeps the
// PSG file's stem).
const GROUPS: Group[] = [
  {
    name: "perich",
    cls: "PerichMillerPopulation2018",
    modality: "spiking",
    type: "irregular",
    typeName: "IrregularTimeSeries",
    kind: "spikes",
    ids: PERICH_SESSIONS.filter((_, i) => i % 9 === 0).slice(0, 12),
    more: `${PERICH_SESSIONS.length} recordings`,
  },
  {
    name: "allen",
    cls: "AllenVisualCodingOphys2016",
    modality: "calcium imaging",
    type: "regular",
    typeName: "RegularTimeSeries",
    kind: "calcium",
    ids: [
      "501574836",
      "501729039",
      "501886692",
      "502254330",
      "502368172",
      "507691735",
      "509799475",
      "531342486",
      "541048140",
    ],
    more: "and more",
  },
  {
    name: "kemp",
    cls: "KempSleepEDF2013",
    modality: "EEG",
    type: "regular",
    typeName: "RegularTimeSeries",
    kind: "eeg",
    ids: [
      "SC4001E0-PSG",
      "SC4002E0-PSG",
      "SC4011E0-PSG",
      "SC4012E0-PSG",
      "SC4021E0-PSG",
      "SC4022E0-PSG",
      "SC4031E0-PSG",
      "SC4032E0-PSG",
    ],
    more: "and more",
  },
];

interface Rec {
  g: number;
  i: number;
  id: string;
  len: number; // fraction of the column width
  seed: number;
}

const BATCH = 8;
const PICK_EVERY = 0.8;
const TRAVEL = 0.75;
const HOLD = 1.6;
const FADE = 0.5;
const CYCLE = BATCH * PICK_EVERY + TRAVEL + HOLD + FADE;
const WIN_FRAC = 0.075; // window width as a fraction of the column (not to scale)

/** Texture of a recording between u0 and u1 (fractions of its length). */
function texture(
  kind: Group["kind"],
  seed: number,
  u0: number,
  u1: number,
  box: Box,
  len: number,
): string {
  const n = Math.max(2, Math.round(box.w / 1.5));
  if (kind === "spikes") {
    // Events on a fixed grid of tiny bins, so any crop shows the same spikes.
    const bins = 260;
    let d = "";
    const b0 = Math.floor(u0 * len * bins);
    const b1 = Math.ceil(u1 * len * bins);
    for (let b = b0; b < b1; b++) {
      const r = hash2(seed, b);
      const rate = 0.18 + 0.5 * Math.max(0, valueNoise(b / 40, seed));
      if (r > rate) continue;
      const t = (b + hash2(b, seed + 3)) / (len * bins);
      if (t < u0 || t >= u1) continue;
      const x = crisp(box.x + ((t - u0) / (u1 - u0)) * box.w);
      const row = Math.floor(hash2(seed + 7, b) * 3);
      const rh = box.h / 3;
      d += `M${x} ${(box.y + row * rh + 0.5).toFixed(1)}v${(rh - 1).toFixed(1)}`;
    }
    return d;
  }
  let d = "";
  for (let k = 0; k <= n; k++) {
    const u = u0 + ((u1 - u0) * k) / n;
    const t = u * len;
    let v: number;
    if (kind === "calcium") {
      const a = Math.max(0, valueNoise(t * 30, seed));
      v = Math.pow(a, 2.2) * 1.6 + 0.04 * valueNoise(t * 400, seed + 1);
      v = Math.min(1, v);
    } else {
      v =
        0.5 +
        0.3 * valueNoise(t * 60, seed) +
        0.18 * valueNoise(t * 260, seed + 2);
    }
    const x = box.x + (k / n) * box.w;
    const y = box.y + box.h - v * box.h;
    d += `${k ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return d;
}

interface Geometry {
  narrow: boolean;
  width: number;
  height: number;
  cols: { x: number; y: number; w: number }[]; // header top-left per group
  stripTop: number[];
  stripH: number;
  stripGap: number;
  perGroup: number[];
  batch: { x: number; y: number; w: number };
  rowH: number;
  laneW: number;
  arrow: { x0: number; x1: number; y: number } | null;
}

function geometry(W: number): Geometry {
  const narrow = W < 1060;
  const stripH = 11;
  const stripGap = 5;
  if (!narrow) {
    const wallW = Math.round(W * 0.6);
    const gap = 26;
    const colW = (wallW - 2 * gap) / 3;
    const cols = GROUPS.map((_, g) => ({ x: g * (colW + gap), y: 0, w: colW }));
    const perGroup = GROUPS.map((gr) => gr.ids.length);
    const batchX = wallW + 96;
    return {
      narrow,
      width: W,
      height: 64 + 12 * (stripH + stripGap) + 26,
      cols,
      stripTop: GROUPS.map(() => 64),
      stripH,
      stripGap,
      perGroup,
      batch: { x: batchX, y: 0, w: W - batchX },
      rowH: 20,
      laneW: 58,
      arrow: { x0: wallW + 14, x1: batchX - 14, y: 124 },
    };
  }
  const perGroup = [7, 5, 5];
  const cols: Geometry["cols"] = [];
  const stripTop: number[] = [];
  let y = 0;
  GROUPS.forEach((_, g) => {
    cols.push({ x: 0, y, w: W });
    stripTop.push(y + 50);
    y += 50 + perGroup[g] * (stripH + stripGap) + 26;
  });
  const by = y + 16;
  return {
    narrow,
    width: W,
    height: by + 40 + BATCH * 20 + 8,
    cols,
    stripTop,
    stripH,
    stripGap,
    perGroup,
    batch: { x: 0, y: by, w: W },
    rowH: 20,
    laneW: 50,
    arrow: null,
  };
}

/** The recordings, drawn once per layout. */
const Wall = memo(function Wall({ G, recs }: { G: Geometry; recs: Rec[][] }) {
  const stripBox = (r: Rec): Box => stripBoxOf(G, r);
  return (
    <g>
      {/* the wall of recordings */}
      {GROUPS.map((gr, g) => {
        const col = G.cols[g];
        const colors = TYPES[gr.type];
        const n = G.perGroup[g];
        return (
          <g key={gr.name}>
            <text
              x={col.x}
              y={col.y + 14}
              fontFamily={MONO}
              fontSize={13}
              fontWeight={700}
              fill={INK}
            >
              "{gr.name}"
              <tspan
                dx={8}
                fontFamily={SANS}
                fontSize={12}
                fontWeight={400}
                fill={MUTE}
              >
                {gr.modality}
              </tspan>
            </text>
            <text
              x={col.x}
              y={col.y + 31}
              fontFamily={MONO}
              fontSize={11}
              fill={MUTE}
            >
              {gr.cls}
            </text>
            <text
              x={col.x}
              y={col.y + 46}
              fontFamily={MONO}
              fontSize={10.5}
              fill={colors.ink}
            >
              {gr.typeName}
            </text>
            {recs[g].slice(0, n).map((r) => {
              const b = stripBox(r);
              return (
                <g key={r.id}>
                  <rect
                    x={b.x + 0.5}
                    y={b.y + 0.5}
                    width={b.w - 1}
                    height={b.h - 1}
                    rx={2}
                    fill={colors.fill}
                    stroke={INK}
                    strokeWidth={1}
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
                    stroke={gr.kind === "spikes" ? INK : "#5b7ea8"}
                    strokeWidth={gr.kind === "spikes" ? 1 : 0.8}
                    strokeOpacity={0.75}
                    shapeRendering={
                      gr.kind === "spikes" ? "crispEdges" : undefined
                    }
                  />
                </g>
              );
            })}
            <text
              x={col.x}
              y={G.stripTop[g] + n * (G.stripH + G.stripGap) + 12}
              fontFamily={MONO}
              fontSize={11}
              fill={MUTE}
            >
              ⋯ {gr.more}
            </text>
          </g>
        );
      })}
    </g>
  );
});

function stripBoxOf(G: Geometry, r: Rec): Box {
  const col = G.cols[r.g];
  return {
    x: col.x,
    y: G.stripTop[r.g] + r.i * (G.stripH + G.stripGap),
    w: col.w * r.len,
    h: G.stripH,
  };
}

function NestedFigure() {
  const [sizeRef, width] = useElementWidth<HTMLDivElement>();
  const [viewRef, animate, reduced] = useShouldAnimate<HTMLDivElement>({
    threshold: 0.2,
  });
  const time = useRef(3.4);
  const [t, setT] = useState(3.4);
  useAnimationFrame((dt) => {
    time.current += dt;
    setT(time.current);
  }, animate);

  const G = useMemo(() => (width > 0 ? geometry(width) : null), [width]);

  // Recordings: ragged lengths, fixed for the page.
  const recs: Rec[][] = useMemo(() => {
    const rng = mulberry32(31);
    return GROUPS.map((gr, g) =>
      gr.ids.map((id, i) => ({
        g,
        i,
        id,
        len: uniform(rng, 0.42, 1),
        seed: 1000 * (g + 1) + i,
      })),
    );
  }, []);

  const cycle = Math.floor(t / CYCLE);
  const ct = reduced ? BATCH * PICK_EVERY + TRAVEL + 0.1 : t - cycle * CYCLE;

  // This batch's picks: recording chosen with probability by length.
  const picks = useMemo(() => {
    if (!G) return [];
    const rng = mulberry32(77 + cycle * 101);
    const pool = recs.flatMap((rs, g) => rs.slice(0, G.perGroup[g]));
    const total = pool.reduce((a, r) => a + r.len, 0);
    return Array.from({ length: BATCH }, () => {
      let x = rng() * total;
      let r = pool[0];
      for (const p of pool) {
        x -= p.len;
        if (x <= 0) {
          r = p;
          break;
        }
      }
      const u0 = uniform(rng, 0, Math.max(0, r.len - WIN_FRAC)) / r.len;
      return { rec: r, u0, u1: u0 + WIN_FRAC / r.len };
    });
  }, [recs, cycle, G?.narrow]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!G) {
    return (
      <div ref={viewRef}>
        <div ref={sizeRef} className="w-full" />
      </div>
    );
  }

  const fade = ct > CYCLE - FADE ? 1 - (ct - (CYCLE - FADE)) / FADE : 1;

  const stripBox = (r: Rec): Box => {
    const col = G.cols[r.g];
    return {
      x: col.x,
      y: G.stripTop[r.g] + r.i * (G.stripH + G.stripGap),
      w: col.w * r.len,
      h: G.stripH,
    };
  };
  const rowBox = (j: number): Box => ({
    x: G.batch.x,
    y: G.batch.y + 40 + j * G.rowH,
    w: G.laneW,
    h: 12,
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
          aria-label="Recordings from three datasets, perich (spiking), allen (calcium imaging) and kemp (EEG), drawn as strips of different lengths. One sampler picks windows across all of them; each window joins one batch, listed by its nested recording id such as perich/c_20131003_center_out_reaching."
        >
          <Wall G={G} recs={recs} />

          {/* sampler arrow */}
          {G.arrow && (
            <g>
              <text
                x={(G.arrow.x0 + G.arrow.x1) / 2}
                y={G.arrow.y - 12}
                textAnchor="middle"
                fontFamily={SANS}
                fontSize={12.5}
                fill={MUTE}
              >
                one sampler
              </text>
              <path
                d={`M${G.arrow.x0} ${crisp(G.arrow.y)}H${G.arrow.x1 - 8}`}
                stroke={INK}
                strokeWidth={1.8}
              />
              <path
                d={`M${G.arrow.x1} ${crisp(G.arrow.y)}l-9 -4.5v9z`}
                fill={INK}
              />
            </g>
          )}

          {/* the batch */}
          <text
            x={G.batch.x}
            y={G.batch.y + 14}
            fontFamily={MONO}
            fontSize={13}
            fontWeight={700}
            fill={INK}
          >
            batch
            <tspan
              dx={8}
              fontFamily={SANS}
              fontSize={12}
              fontWeight={400}
              fill={MUTE}
            >
              one DataLoader, three datasets
            </tspan>
          </text>
          <path
            d={`M${G.batch.x} ${crisp(G.batch.y + 24)}H${G.batch.x + G.batch.w}`}
            stroke="#d5d9de"
            strokeWidth={1}
          />

          <g style={{ opacity: fade }}>
            {picks.map((p, j) => {
              const start = j * PICK_EVERY;
              if (ct < start) return null;
              const gr = GROUPS[p.rec.g];
              const sb = stripBox(p.rec);
              const wb: Box = {
                x: sb.x + p.u0 * sb.w,
                y: sb.y - 2,
                w: (p.u1 - p.u0) * sb.w,
                h: sb.h + 4,
              };
              const rb = rowBox(j);
              const u = ease((ct - start) / TRAVEL);
              const arrived = ct - start >= TRAVEL;
              const glyph: Box = {
                x: lerp(wb.x, rb.x, u),
                y: lerp(wb.y, rb.y, u),
                w: lerp(wb.w, rb.w, u),
                h: lerp(wb.h, rb.h, u),
              };
              const colors = TYPES[gr.type];
              return (
                <g key={j}>
                  {/* the window on its recording */}
                  <rect
                    className={reduced ? undefined : "grow-y"}
                    x={wb.x}
                    y={wb.y}
                    width={wb.w}
                    height={wb.h}
                    fill={WINDOW_TINT}
                    fillOpacity={0.55}
                    stroke={INK}
                    strokeWidth={1.1}
                    strokeDasharray="2.5 2"
                    style={{ mixBlendMode: "multiply" }}
                  />
                  {!arrived && (
                    <rect
                      x={glyph.x}
                      y={glyph.y}
                      width={glyph.w}
                      height={glyph.h}
                      rx={1.5}
                      fill={WINDOW_TINT}
                      fillOpacity={0.7}
                      stroke={INK}
                      strokeWidth={1}
                      strokeDasharray="2.5 2"
                    />
                  )}
                  {arrived && (
                    <g>
                      <rect
                        x={rb.x + 0.5}
                        y={rb.y + 0.5}
                        width={rb.w - 1}
                        height={rb.h - 1}
                        rx={2}
                        fill={colors.fill}
                        stroke={INK}
                        strokeWidth={1}
                      />
                      <path
                        d={texture(
                          gr.kind,
                          p.rec.seed,
                          p.u0,
                          p.u1,
                          {
                            x: rb.x + 2,
                            y: rb.y + 1.5,
                            w: rb.w - 4,
                            h: rb.h - 3,
                          },
                          p.rec.len,
                        )}
                        fill="none"
                        stroke={gr.kind === "spikes" ? INK : "#2b4f78"}
                        strokeWidth={1}
                        shapeRendering={
                          gr.kind === "spikes" ? "crispEdges" : undefined
                        }
                      />
                      <text
                        x={rb.x + rb.w + 10}
                        y={rb.y + 10}
                        fontFamily={MONO}
                        fontSize={G.narrow ? 10.5 : 11.5}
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
