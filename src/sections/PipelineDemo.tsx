import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { C, Reveal, Section } from "../components/Section";
import { COLORS, withAlpha } from "../lib/colors";
import {
  useGrowingVisual,
  useInView,
  useInterval,
  useShouldAnimate,
} from "../lib/hooks";
import { mulberry32, uniform, type Rng } from "../lib/random";
import {
  makeSession,
  tracePoints,
  type Modality,
  type Session,
} from "../lib/synth";

const BATCH = 4;
const TICK_MS = 950;
const WINDOW = 2.0;

interface DatasetDef {
  key: string;
  cls: string;
  modality: Modality;
  label: string;
  color: string;
  sessions: string[];
  transform?: string;
}

const DATASETS: DatasetDef[] = [
  {
    key: "perich",
    cls: "PerichMillerPopulation2018",
    modality: "spikes",
    label: "spikes",
    color: COLORS.spikes,
    sessions: [
      "c_20160914_center_out_reaching",
      "c_20161005_center_out_reaching",
      "j_20160405_center_out_reaching",
    ],
    transform: "UnitDropout",
  },
  {
    key: "allen",
    cls: "AllenVisualCodingOphys2016",
    modality: "calcium",
    label: "calcium",
    color: COLORS.calcium,
    sessions: ["500855614", "500860585"],
  },
  {
    key: "klinzing",
    cls: "KlinzingSleepDS005555",
    modality: "eeg",
    label: "EEG",
    color: COLORS.eeg,
    sessions: [
      "sub-100_task-Sleep_acq-headband",
      "sub-101_task-Sleep_acq-headband",
    ],
  },
];

const ALL_SESSIONS = DATASETS.flatMap((d, ds) =>
  d.sessions.map((_, sess) => ({ ds, sess })),
);

/* -------------------------------------------------------------------------- */
/* Pipeline state                                                             */
/* -------------------------------------------------------------------------- */

type Stage = "spawn" | "transform" | "collate" | "model";

type Plot =
  | { kind: "raster"; rows: string[] }
  | { kind: "traces"; rows: string[] };

interface Card {
  id: number;
  ds: number;
  sess: number;
  start: number;
  stage: Stage;
  slot: number;
  plot: Plot;
  dropped: boolean[];
}

interface PipeState {
  cards: Card[];
  step: number;
  nextId: number;
  picked: { ds: number; sess: number; start: number } | null;
}

const VB_W = 100;
const VB_H = 50;

function makePlot(session: Session, start: number): Plot {
  const end = start + WINDOW;
  const band = VB_H / session.rows;
  if (session.modality === "spikes") {
    const rows = session.spikes!.map((times, r) => {
      let d = "";
      for (const t of times) {
        if (t < start || t >= end) continue;
        const x = ((t - start) / WINDOW) * VB_W;
        d += `M${x.toFixed(1)} ${(r * band + 0.8).toFixed(1)}V${((r + 1) * band - 0.8).toFixed(1)}`;
      }
      return d;
    });
    return { kind: "raster", rows };
  }
  const rows = session.traces!.map((trace, r) =>
    tracePoints(
      trace,
      session.rate!,
      start,
      end,
      VB_W,
      r * band + 0.8,
      band - 1.6,
      70,
    ),
  );
  return { kind: "traces", rows };
}

function advance(prev: PipeState, rng: Rng, sessions: Session[][]): PipeState {
  // Cards that flew into the model last tick are done.
  let cards = prev.cards.filter((c) => c.stage !== "model");
  let step = prev.step;

  // A full batch goes to the model.
  if (cards.filter((c) => c.stage === "collate").length >= BATCH) {
    cards = cards.map((c) =>
      c.stage === "collate" ? { ...c, stage: "model" } : c,
    );
    step += 1;
  }

  // Everything else moves one stage along.
  let slot = cards.filter((c) => c.stage === "collate").length;
  cards = cards.map((c) => {
    if (c.stage === "transform")
      return { ...c, stage: "collate", slot: slot++ };
    if (c.stage === "spawn") return { ...c, stage: "transform" };
    return c;
  });

  // The sampler picks a new window.
  const { ds, sess } = ALL_SESSIONS[Math.floor(rng() * ALL_SESSIONS.length)];
  const session = sessions[ds][sess];
  const start =
    Math.round(uniform(rng, 1, session.duration - WINDOW - 1) * 100) / 100;
  const plot = makePlot(session, start);
  const dropped = plot.rows.map(() => !!DATASETS[ds].transform && rng() < 0.35);
  cards.push({
    id: prev.nextId,
    ds,
    sess,
    start,
    stage: "spawn",
    slot: 0,
    plot,
    dropped,
  });

  return { cards, step, nextId: prev.nextId + 1, picked: { ds, sess, start } };
}

/* -------------------------------------------------------------------------- */
/* Geometry                                                                   */
/* -------------------------------------------------------------------------- */

/**
 * Three layouts, by the width the demo has:
 * - wide: one row, datasets -> transform -> collate -> model.
 * - tablet and phone: the datasets on top, then one row of
 *   transform -> collate -> model below them.
 */
type Mode = "phone" | "tablet" | "wide";
const modeFor = (w: number): Mode =>
  w === 0 || w >= 900 ? "wide" : w >= 560 ? "tablet" : "phone";

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

interface Geom {
  mode: Mode;
  /** Sample card size; the stage slots have the same size. */
  cardW: number;
  cardH: number;
  /** Recording chips, and the gaps between them. */
  chipH: number;
  rowGap: number;
  /** Below the datasets' header, and (wide) below each dataset's label. */
  headGap: number;
  labelGap: number;
  /** Wide only: the datasets' width, and the arrows'. */
  panelW: number;
  arrowW: number;
  /** Whether each dataset shows its class name. */
  showClass: boolean;
  /** Space between the datasets and the stages (tablet and phone). */
  midGap: number;
  /** The model's round badge. */
  orb: number;
  /** The demo's total height. */
  total: number;
}

/**
 * The layout at a given growth `g`, from 0 (the base size, which fits the
 * smallest screens) to 1 (the largest it gets). The heights below mirror the
 * classes used in the markup, so `total` is the demo's real height.
 */
function geomAt(width: number, g: number): Geom {
  const mode = modeFor(width);
  if (mode === "phone") {
    // Frame padding 11, arrows 16, model 60: two stage boxes share the rest.
    const boxW = (width - 98 - 16) / 2;
    const cardW = Math.floor(boxW - 14);
    const cardH = Math.round(cardW * lerp(0.6, 0.95, g));
    const chipH = lerp(20, 34, g);
    const rowGap = lerp(4, 8, g);
    const midGap = lerp(10, 60, g);
    return {
      mode,
      cardW,
      cardH,
      chipH,
      rowGap,
      midGap,
      headGap: 4,
      labelGap: 0,
      panelW: 0,
      arrowW: 16,
      showClass: false,
      orb: lerp(34, 46, g),
      // frame top 15, header 14 + 4, stage box 54 + card, frame bottom 11
      total: 98 + 3 * chipH + 2 * rowGap + midGap + cardH,
    };
  }
  if (mode === "tablet") {
    // Frame padding 17, arrows 36, model 132.
    const boxW = (width - 168 - 34 - 36) / 2;
    const cardW = Math.floor(Math.min(boxW - 22, lerp(140, 216, g)));
    const cardH = Math.round(cardW / lerp(1.5, 1.3, g));
    const chipH = lerp(26, 44, g);
    const rowGap = lerp(8, 14, g);
    const midGap = lerp(16, 80, g);
    return {
      mode,
      cardW,
      cardH,
      chipH,
      rowGap,
      midGap,
      headGap: 8,
      labelGap: 0,
      panelW: 0,
      arrowW: 36,
      showClass: width >= 680,
      orb: lerp(56, 72, g),
      // frame top 19, header 16 + 8, stage box 76 + card, frame bottom 15
      total: 134 + 3 * chipH + 2 * rowGap + midGap + cardH,
    };
  }
  // Across: the frame (border and padding 38) holds the datasets, two stage
  // boxes (card + 26) and the arrows between them; then an arrow and the
  // model (132). The datasets and the arrows share what the boxes leave.
  const fixed = 38 + 132;
  const maxCardW = Math.floor((width - fixed - 260 - 3 * 36) / 2 - 26);
  const cardW = Math.min(Math.round(lerp(128, 184, g)), maxCardW);
  const free = width - fixed - 2 * (cardW + 26);
  const panelW = Math.min(400, free - 3 * 36);
  const arrowW = Math.min(80, 36 + (free - 3 * 36 - panelW) / 3);
  const cardH = Math.round(cardW / 1.5);
  const chipH = lerp(32, 60, g);
  const rowGap = lerp(12, 30, g);
  const headGap = lerp(12, 18, g);
  const labelGap = lerp(6, 8, g);
  const orb = lerp(76, 100, g);
  // its box 26, header 18, then a label (16) and a row of chips per dataset
  const datasets = 26 + 18 + headGap + 3 * (16 + labelGap + chipH) + 2 * rowGap;
  const stage = 82 + cardH;
  const model = 110 + orb;
  return {
    mode,
    cardW,
    cardH,
    chipH,
    rowGap,
    midGap: 0,
    headGap,
    labelGap,
    panelW,
    arrowW,
    showClass: true,
    orb,
    // frame padding and border: 40
    total: 40 + Math.max(datasets, stage, model),
  };
}

/** The largest layout that fits in `height`. */
function geomFor(width: number, height: number): Geom {
  const lo = geomAt(width, 0);
  if (height <= lo.total) return lo;
  const hi = geomAt(width, 1);
  if (height >= hi.total) return hi;
  let a = 0;
  let b = 1;
  for (let i = 0; i < 14; i++) {
    const m = (a + b) / 2;
    if (geomAt(width, m).total <= height) a = m;
    else b = m;
  }
  return geomAt(width, a);
}

/* -------------------------------------------------------------------------- */
/* Pieces                                                                     */
/* -------------------------------------------------------------------------- */

interface Point {
  x: number;
  y: number;
}

interface Anchors {
  sessions: Record<string, Point>;
  transform: Point;
  collate: Point;
  model: Point;
}

function SampleCard({
  card,
  anchors,
  geom,
  reduced,
}: {
  card: Card;
  anchors: Anchors;
  geom: Geom;
  reduced: boolean;
}) {
  const d = DATASETS[card.ds];
  const w = geom.cardW;
  const h = geom.cardH;
  const phone = geom.mode === "phone";

  let p: Point;
  let scale = 1;
  let opacity = 1;
  let z = 20;
  if (card.stage === "spawn") {
    // Emerge from the recording's chip.
    p = anchors.sessions[`${card.ds}-${card.sess}`];
    scale = Math.min(0.5, (geom.chipH * 0.9) / h);
    z = 30;
  } else if (card.stage === "transform") {
    p = anchors.transform;
  } else if (card.stage === "collate") {
    // Stacked, a little offset, so the batch fills up visibly.
    const o = (card.slot - (BATCH - 1) / 2) * (phone ? 4 : 7);
    p = { x: anchors.collate.x + o, y: anchors.collate.y - o };
    scale = phone ? 0.86 : 0.9;
    z = 10 + card.slot;
  } else {
    p = anchors.model;
    scale = 0.2;
    opacity = 0;
  }
  if (!p) return null;

  const style: CSSProperties = {
    width: w,
    height: h,
    transform: `translate(${p.x - w / 2}px, ${p.y - h / 2}px) scale(${scale})`,
    opacity,
    zIndex: z,
    borderColor: withAlpha(d.color, 0.55),
    transition: reduced
      ? "none"
      : "transform 720ms cubic-bezier(0.3, 0.7, 0.2, 1), opacity 600ms ease-in, border-color 300ms, width 300ms, height 300ms",
  };
  const transformed = card.stage !== "spawn";

  return (
    <div
      className={`pointer-events-none absolute top-0 left-0 flex animate-fade-in flex-col rounded-lg border bg-[#141414] shadow-[0_10px_30px_-10px_rgba(0,0,0,0.9)] ${
        phone ? "px-1.5 pt-1 pb-1.5" : "px-2 pt-1.5 pb-2"
      }`}
      style={style}
      aria-hidden
    >
      <div
        className={`flex items-baseline justify-between gap-1.5 font-mono leading-3 ${
          phone ? "text-[8px]" : "text-[9px]"
        }`}
      >
        <span className="truncate" style={{ color: d.color }}>
          {d.key}
        </span>
        {w >= 110 && (
          <span className="shrink-0 text-gray-500">
            {card.start.toFixed(1)}–{(card.start + WINDOW).toFixed(1)}s
          </span>
        )}
      </div>
      <svg
        viewBox={`0 0 ${VB_W} ${VB_H}`}
        preserveAspectRatio="none"
        className="mt-1 w-full flex-1"
      >
        {card.plot.rows.map((row, r) => {
          const dropped = transformed && card.dropped[r];
          return card.plot.kind === "raster" ? (
            <path
              key={r}
              d={row}
              stroke={dropped ? "#ef4444" : d.color}
              strokeWidth={0.9}
              vectorEffect="non-scaling-stroke"
              style={{
                opacity: dropped ? 0.18 : 1,
                transition: "opacity 500ms, stroke 500ms",
              }}
            />
          ) : (
            <polyline
              key={r}
              points={row}
              fill="none"
              stroke={d.color}
              strokeWidth={1}
              vectorEffect="non-scaling-stroke"
            />
          );
        })}
      </svg>
    </div>
  );
}

/** A dashed arrow that stretches to its width. */
function FlowArrow({
  className = "",
  width,
}: {
  className?: string;
  width?: number;
}) {
  return (
    <div
      className={`flex items-center ${className}`}
      style={{ width }}
      aria-hidden
    >
      <svg className="h-2.5 min-w-0 flex-1">
        <line
          x1="0"
          y1="5"
          x2="100%"
          y2="5"
          stroke="rgba(255,255,255,0.45)"
          strokeWidth="1.5"
          className="animate-dash-flow"
        />
      </svg>
      <svg width="6" height="10" viewBox="0 0 6 10" className="shrink-0">
        <polygon points="0,1 6,5 0,9" fill="rgba(255,255,255,0.6)" />
      </svg>
    </div>
  );
}

/** The DataLoader's label, sitting on its dashed frame. */
function FrameLegend({ mode }: { mode: Mode }) {
  return (
    <div
      className={`absolute -top-[7px] bg-ink px-1.5 font-mono leading-[14px] text-red-300/80 ${
        mode === "phone" ? "left-2 text-[10px]" : "left-3.5 text-[11px]"
      }`}
    >
      torch.utils.data.DataLoader
    </div>
  );
}

function StageBox({
  title,
  color,
  subtitle,
  slotRef,
  geom,
  className = "",
}: {
  title: string;
  color: string;
  subtitle: ReactNode;
  slotRef: (el: HTMLDivElement | null) => void;
  geom: Geom;
  className?: string;
}) {
  const { mode } = geom;
  return (
    <div
      className={`flex flex-col items-center border border-white/10 bg-[#121212] ${
        mode === "phone"
          ? "rounded-lg px-1.5 py-1.5"
          : mode === "tablet"
            ? "rounded-xl p-2.5"
            : "rounded-xl p-3"
      } ${className}`}
    >
      <div
        className={`font-mono ${mode === "phone" ? "text-[11px] leading-[14px]" : "text-xs leading-4"}`}
        style={{ color }}
      >
        {title}
      </div>
      <div
        className={`w-full overflow-hidden text-center font-mono whitespace-nowrap text-gray-500 ${
          mode === "phone"
            ? "h-[22px] text-[9px] leading-[11px]"
            : "h-8 text-[10px] leading-4"
        }`}
      >
        {subtitle}
      </div>
      <div
        ref={slotRef}
        className={
          mode === "phone" ? "mt-1" : mode === "tablet" ? "mt-1.5" : "mt-2"
        }
        style={{ width: geom.cardW, height: geom.cardH }}
      />
    </div>
  );
}

function ModelBox({
  geom,
  step,
  orbRef,
}: {
  geom: Geom;
  step: number;
  orbRef: (el: HTMLDivElement | null) => void;
}) {
  const { mode } = geom;
  const phone = mode === "phone";
  return (
    <div
      className={`flex shrink-0 flex-col items-center border border-flame/40 bg-flame/[0.06] ${
        phone
          ? "w-[60px] rounded-lg py-2"
          : mode === "tablet"
            ? "w-[132px] rounded-xl p-3"
            : "w-[132px] rounded-xl px-3 py-4"
      }`}
    >
      <div
        className={`font-mono text-flame ${
          phone
            ? "text-[11px] leading-[14px]"
            : mode === "tablet"
              ? "text-xs leading-4"
              : "text-sm leading-5"
        }`}
      >
        model
      </div>
      {!phone && (
        <div className="text-center text-[11px] leading-4 text-gray-400">
          any torch.nn.Module
        </div>
      )}
      <div
        ref={orbRef}
        className={`relative flex items-center justify-center rounded-full border border-flame/50 bg-[#1a120c] ${
          phone ? "mt-1.5" : mode === "tablet" ? "mt-2" : "mt-3"
        }`}
        style={{ width: geom.orb, height: geom.orb }}
      >
        <span
          key={step}
          className="absolute inset-0 animate-pulse-ring rounded-full"
        />
        <img
          src="/images/torchbrain.svg"
          alt=""
          style={{ height: Math.round(geom.orb * 0.55) }}
        />
      </div>
      <div
        className={`font-mono text-gray-400 ${
          phone
            ? "mt-1.5 text-[9px] leading-3"
            : mode === "tablet"
              ? "mt-2 text-xs leading-4"
              : "mt-3 text-xs leading-4"
        }`}
      >
        step <span className="text-white tabular-nums">{step}</span>
      </div>
    </div>
  );
}

/** The `NestedDataset`: each dataset's key and its recordings. */
function Datasets({
  geom,
  picked,
  chipRef,
}: {
  geom: Geom;
  picked: PipeState["picked"];
  chipRef: (key: string) => (el: HTMLDivElement | null) => void;
}) {
  const { mode, chipH, rowGap } = geom;
  const phone = mode === "phone";
  const wide = mode === "wide";
  // Tall chips on wide screens also show the recording's id.
  const showId = wide && chipH >= 40;

  const chips = (d: DatasetDef, ds: number) => (
    <div className={`flex min-w-0 flex-1 ${phone ? "gap-1" : "gap-1.5"}`}>
      {d.sessions.map((s, sess) => {
        const on = picked?.ds === ds && picked.sess === sess;
        return (
          <div
            key={s}
            ref={chipRef(`${ds}-${sess}`)}
            title={s}
            className={`flex min-w-0 flex-1 flex-col items-center justify-center overflow-hidden rounded-md border font-mono whitespace-nowrap transition-[background-color,border-color,color] duration-300 ${
              phone ? "px-0.5 text-[9px]" : "px-1.5 text-[10px]"
            }`}
            style={{
              height: chipH,
              borderColor: on ? d.color : "rgba(255,255,255,0.1)",
              background: on
                ? withAlpha(d.color, 0.2)
                : "rgba(255,255,255,0.02)",
              color: on ? d.color : "#6b7280",
            }}
          >
            <span className="leading-[13px]">
              {d.label} {sess + 1}
            </span>
            {showId && (
              <span
                className="max-w-full truncate text-[9px] leading-3 transition-opacity duration-300"
                style={{ opacity: on ? 0.75 : 0.6 }}
              >
                {s}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );

  return (
    <div
      className={`flex min-w-0 flex-col ${
        wide ? "rounded-xl border border-white/10 bg-[#121212] p-3" : ""
      }`}
    >
      <div
        className={`flex items-baseline justify-between gap-2 font-mono ${
          phone
            ? "text-[10px] leading-[14px]"
            : wide
              ? "text-xs leading-[18px]"
              : "text-[11px] leading-4"
        }`}
      >
        <span className="text-sky-300">NestedDataset</span>
        <span className="truncate text-gray-500">
          {phone || (wide && geom.panelW < 310)
            ? "7 recordings"
            : "3 datasets · 7 recordings"}
        </span>
      </div>
      <div
        className="flex flex-col"
        style={{ gap: rowGap, marginTop: geom.headGap }}
      >
        {DATASETS.map((d, ds) =>
          wide ? (
            <div key={d.key}>
              <div className="flex min-w-0 items-baseline gap-2 font-mono text-[11px] leading-4">
                <span style={{ color: d.color }}>"{d.key}"</span>
                <span className="truncate text-gray-500">{d.cls}</span>
              </div>
              <div className="flex" style={{ marginTop: geom.labelGap }}>
                {chips(d, ds)}
              </div>
            </div>
          ) : (
            <div
              key={d.key}
              className={`flex items-center font-mono ${phone ? "gap-1.5 text-[10px]" : "gap-2 text-[11px]"}`}
            >
              <span
                className={`shrink-0 ${phone ? "w-[62px]" : "w-[84px]"}`}
                style={{ color: d.color }}
              >
                "{d.key}"
              </span>
              {geom.showClass && (
                <span className="w-[180px] shrink-0 truncate text-gray-500">
                  {d.cls}
                </span>
              )}
              {chips(d, ds)}
            </div>
          ),
        )}
      </div>
    </div>
  );
}

/** What the sampler just picked: the live line under the demo. */
function IndexLine({
  picked,
  mode,
  width,
}: {
  picked: PipeState["picked"];
  mode: Mode;
  width: number;
}) {
  const phone = mode === "phone";
  const d = picked && DATASETS[picked.ds];
  const end = picked
    ? `, ${picked.start.toFixed(2)}, ${(picked.start + WINDOW).toFixed(2)})`
    : ", …, …)";
  // Shorten the recording id to fit the line. Monospace glyphs are 0.6em wide;
  // everything but the id takes `fixed` characters.
  const charW = (phone ? 11 : 13) * 0.6;
  const fixed = "DatasetIndex(".length + 2 + end.length + (phone ? 0 : 28);
  const room = Math.max(8, Math.floor(width / charW) - fixed);
  let rest = d && picked ? `/${d.sessions[picked.sess]}` : "";
  if (d && d.key.length + rest.length > room)
    rest = rest.slice(0, Math.max(1, room - d.key.length - 1)) + "…";

  return (
    <div
      className={`mt-3 flex min-w-0 items-baseline font-mono whitespace-pre ${
        phone ? "text-[11px] leading-4" : "text-[13px] leading-5"
      }`}
    >
      {!phone && (
        <>
          <span className="text-irregular">RandomFixedWindowSampler</span>
          <span className="text-gray-500"> → </span>
        </>
      )}
      <span className="text-sky-300">DatasetIndex</span>
      <span className="text-gray-400">(</span>
      <span className="min-w-0 overflow-hidden text-amber-200">
        "
        {d ? (
          <>
            <span style={{ color: d.color }}>{d.key}</span>
            {rest}
          </>
        ) : (
          "…"
        )}
        "
      </span>
      <span className="text-gray-400">{end}</span>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Section                                                                    */
/* -------------------------------------------------------------------------- */

function PipelineDemo() {
  const [nearRef, near] = useInView<HTMLDivElement>({
    once: true,
    rootMargin: "600px",
  });
  const [viewRef, animate, reduced] = useShouldAnimate<HTMLDivElement>({
    threshold: 0.25,
  });
  const { outerRef, outerStyle, visualRef, size } = useGrowingVisual<
    HTMLDivElement,
    HTMLDivElement
  >((w) => geomAt(w, 1).total);
  const geom = useMemo(
    () => geomFor(size.width, size.height),
    [size.width, size.height],
  );
  const { mode } = geom;

  const sessions = useMemo(
    () =>
      near
        ? DATASETS.map((d, ds) =>
            d.sessions.map((_, sess) =>
              makeSession(d.modality, 11 + ds * 10 + sess),
            ),
          )
        : null,
    [near],
  );

  const rng = useRef(mulberry32(2024));
  const [pipe, setPipe] = useState<PipeState>({
    cards: [],
    step: 0,
    nextId: 0,
    picked: null,
  });
  const pipeRef = useRef(pipe);

  // Start with a few samples in flight (or a full static snapshot without motion).
  useEffect(() => {
    if (!sessions) return;
    let s: PipeState = { cards: [], step: 0, nextId: 0, picked: null };
    const warmup = reduced ? 9 : 3;
    for (let i = 0; i < warmup; i++) s = advance(s, rng.current, sessions);
    if (reduced) s = { ...s, step: 41 };
    pipeRef.current = s;
    setPipe(s);
  }, [sessions, reduced]);

  // Where cards rest at each stage, measured from the layout.
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sessionEls = useRef<Record<string, HTMLDivElement | null>>({});
  const stageEls = useRef<Record<string, HTMLDivElement | null>>({});
  const [anchors, setAnchors] = useState<Anchors | null>(null);

  const measure = useCallback(() => {
    const c = containerRef.current;
    if (!c) return;
    const base = c.getBoundingClientRect();
    const center = (el: HTMLElement | null | undefined): Point | null => {
      if (!el || !el.isConnected) return null;
      const r = el.getBoundingClientRect();
      return {
        x: r.left - base.left + r.width / 2,
        y: r.top - base.top + r.height / 2,
      };
    };
    const sess: Record<string, Point> = {};
    for (const [k, el] of Object.entries(sessionEls.current)) {
      const p = center(el);
      if (p) sess[k] = p;
    }
    const transform = center(stageEls.current.transform);
    const collate = center(stageEls.current.collate);
    const model = center(stageEls.current.model);
    if (!transform || !collate || !model) return;
    const next: Anchors = { sessions: sess, transform, collate, model };
    setAnchors((prev) =>
      prev && JSON.stringify(prev) === JSON.stringify(next) ? prev : next,
    );
  }, []);

  // Re-measure when the layout changes size (and after it re-renders).
  useEffect(() => {
    const c = containerRef.current;
    if (!c) return;
    const observer = new ResizeObserver(measure);
    observer.observe(c);
    return () => observer.disconnect();
  }, [measure, sessions]);
  useLayoutEffect(measure, [measure, geom, sessions]);

  useInterval(
    () => {
      if (!sessions) return;
      measure();
      const next = advance(pipeRef.current, rng.current, sessions);
      pipeRef.current = next;
      setPipe(next);
    },
    animate && sessions ? TICK_MS : null,
  );

  const chipRef = useCallback(
    (key: string) => (el: HTMLDivElement | null) => {
      sessionEls.current[key] = el;
    },
    [],
  );
  const stageRef = (key: string) => (el: HTMLDivElement | null) => {
    stageEls.current[key] = el;
  };

  const picked = pipe.picked;
  const inTransform = pipe.cards.find((c) => c.stage === "transform");
  const transformLabel = inTransform ? (
    <>
      {DATASETS[inTransform.ds].transform && (
        <span className="block text-cyan-300">
          {DATASETS[inTransform.ds].transform}()
        </span>
      )}
      <span className="block text-gray-300">my_input_fn</span>
    </>
  ) : null;
  const inBatch = Math.min(
    BATCH,
    pipe.cards.filter((c) => c.stage === "collate").length,
  );
  const collateLabel = (
    <>
      <span className="block">batch_size={BATCH}</span>
      <span className="block tabular-nums">
        {inBatch} / {BATCH}
      </span>
    </>
  );

  const transformBox = (
    <StageBox
      title="transform"
      color="#67e8f9"
      subtitle={transformLabel}
      slotRef={stageRef("transform")}
      geom={geom}
      className={mode === "wide" ? "shrink-0" : "min-w-0 flex-1"}
    />
  );
  const collateBox = (
    <StageBox
      title="collate"
      color="#fdba74"
      subtitle={collateLabel}
      slotRef={stageRef("collate")}
      geom={geom}
      className={mode === "wide" ? "shrink-0" : "min-w-0 flex-1"}
    />
  );
  const modelBox = (
    <ModelBox geom={geom} step={pipe.step} orbRef={stageRef("model")} />
  );

  const phone = mode === "phone";
  const pad = phone ? "px-[11px]" : "px-[17px]";

  const layout =
    mode === "wide" ? (
      <div className="flex h-full items-stretch justify-center">
        {/* everything the DataLoader drives */}
        <div className="relative flex items-center rounded-2xl border border-dashed border-red-300/30 px-[18px] pt-[22px] pb-4">
          <FrameLegend mode={mode} />
          <div className="shrink-0" style={{ width: geom.panelW }}>
            <Datasets geom={geom} picked={picked} chipRef={chipRef} />
          </div>
          <FlowArrow className="shrink-0 px-1" width={geom.arrowW} />
          {transformBox}
          <FlowArrow className="shrink-0 px-1" width={geom.arrowW} />
          {collateBox}
        </div>
        <FlowArrow className="shrink-0 px-1" width={geom.arrowW} />
        <div className="flex items-center">{modelBox}</div>
      </div>
    ) : (
      // The DataLoader's frame spans the datasets and the first two stages;
      // the model sits beside it, level with the stages.
      <div className="grid h-full grid-cols-[minmax(0,1fr)_auto] grid-rows-[minmax(0,1fr)_auto]">
        <div className="pointer-events-none relative col-start-1 row-span-2 row-start-1 rounded-xl border border-dashed border-red-300/30">
          <FrameLegend mode={mode} />
        </div>
        <div
          className={`col-start-1 row-start-1 flex min-w-0 flex-col ${pad} ${
            phone ? "pt-[15px]" : "pt-[19px]"
          }`}
        >
          <Datasets geom={geom} picked={picked} chipRef={chipRef} />
          <div
            className="flex flex-1 items-center justify-center font-mono text-[10px] text-irregular/70"
            style={{ minHeight: geom.midGap }}
          >
            {geom.midGap >= 28 && <span>↓ RandomFixedWindowSampler</span>}
          </div>
        </div>
        <div
          className={`col-start-1 row-start-2 flex min-w-0 items-center ${pad} ${
            phone ? "pb-[11px]" : "pb-[15px]"
          }`}
        >
          {transformBox}
          <FlowArrow className="shrink-0" width={geom.arrowW} />
          {collateBox}
        </div>
        <div
          className={`col-start-2 row-start-2 flex items-center ${
            phone ? "pb-[11px]" : "pb-[15px]"
          }`}
        >
          <FlowArrow className="shrink-0" width={geom.arrowW} />
          {modelBox}
        </div>
      </div>
    );

  return (
    <Section
      id="multi-dataset"
      eyebrow="Multi-dataset training"
      title="Many labs and modalities. One DataLoader."
      lead={
        <>
          Wrap datasets from different labs, species and modalities in a{" "}
          <C>NestedDataset</C>, then train one model on all of them. Everything
          after the <C>DataLoader</C> is plain PyTorch.
        </>
      }
    >
      <div
        ref={(el) => {
          nearRef.current = el;
          outerRef.current = el;
        }}
        className="flex grow flex-col"
        style={outerStyle}
      >
        <Reveal className="flex grow flex-col">
          <div ref={viewRef} className="flex grow flex-col">
            <div
              ref={visualRef}
              className="relative grow"
              style={{ minHeight: geomAt(size.width, 0).total }}
            >
              <div ref={containerRef} className="absolute inset-0">
                {size.width > 0 && layout}
                {anchors &&
                  size.width > 0 &&
                  pipe.cards.map((card) => (
                    <SampleCard
                      key={card.id}
                      card={card}
                      anchors={anchors}
                      geom={geom}
                      reduced={reduced}
                    />
                  ))}
              </div>
            </div>
            <IndexLine picked={picked} mode={mode} width={size.width} />
          </div>
        </Reveal>
      </div>
    </Section>
  );
}

export default PipelineDemo;
