import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import Code from "../components/Code";
import { C, Reveal, Section } from "../components/Section";
import { COLORS, withAlpha } from "../lib/colors";
import { useInView, useInterval, useShouldAnimate } from "../lib/hooks";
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
  compact,
}: {
  card: Card;
  anchors: Anchors;
  compact: boolean;
}) {
  const d = DATASETS[card.ds];
  const w = compact ? 104 : 120;
  const h = compact ? 70 : 80;

  let p: Point;
  let scale = 1;
  let opacity = 1;
  let z = 20;
  if (card.stage === "spawn") {
    p = anchors.sessions[`${card.ds}-${card.sess}`];
    scale = 0.35;
    z = 30;
  } else if (card.stage === "transform") {
    p = anchors.transform;
  } else if (card.stage === "collate") {
    const o = (card.slot - (BATCH - 1) / 2) * 7;
    p = { x: anchors.collate.x + o, y: anchors.collate.y - o };
    scale = 0.92;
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
    transition:
      "transform 720ms cubic-bezier(0.3, 0.7, 0.2, 1), opacity 600ms ease-in, border-color 300ms",
  };
  const transformed = card.stage !== "spawn";

  return (
    <div
      className="pointer-events-none absolute top-0 left-0 flex animate-fade-in flex-col rounded-lg border bg-[#141414] px-2 pt-1.5 pb-2 shadow-[0_10px_30px_-10px_rgba(0,0,0,0.9)]"
      style={style}
      aria-hidden
    >
      <div className="flex items-baseline justify-between font-mono text-[9px] leading-3">
        <span style={{ color: d.color }}>{d.key}</span>
        <span className="text-gray-500">
          {card.start.toFixed(1)}–{(card.start + WINDOW).toFixed(1)}s
        </span>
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

function FlowArrow() {
  return (
    <div
      className="flex shrink-0 items-center justify-center py-1.5 lg:px-0.5 lg:py-0"
      aria-hidden
    >
      <svg
        width="36"
        height="14"
        viewBox="0 0 36 14"
        className="hidden lg:block"
      >
        <line
          x1="0"
          y1="7"
          x2="27"
          y2="7"
          stroke="rgba(255,255,255,0.45)"
          strokeWidth="1.5"
          className="animate-dash-flow"
        />
        <polygon points="26,2 35,7 26,12" fill="rgba(255,255,255,0.6)" />
      </svg>
      <svg width="14" height="30" viewBox="0 0 14 30" className="lg:hidden">
        <line
          x1="7"
          y1="0"
          x2="7"
          y2="21"
          stroke="rgba(255,255,255,0.45)"
          strokeWidth="1.5"
          className="animate-dash-flow"
        />
        <polygon points="2,20 7,29 12,20" fill="rgba(255,255,255,0.6)" />
      </svg>
    </div>
  );
}

function StageBox({
  title,
  subtitle,
  slotRef,
  color,
  children,
}: {
  title: string;
  subtitle: ReactNode;
  slotRef: (el: HTMLDivElement | null) => void;
  color: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex w-full flex-col items-center rounded-xl border border-white/10 bg-[#121212] p-3 lg:w-[148px] lg:shrink-0">
      <div className="font-mono text-xs" style={{ color }}>
        {title}
      </div>
      <div className="mt-0.5 min-h-8 text-center font-mono text-[10px] leading-4 text-gray-500">
        {subtitle}
      </div>
      <div ref={slotRef} className="mt-1 h-[96px] w-[128px]" />
      {children}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Section                                                                    */
/* -------------------------------------------------------------------------- */

const CODE = `from torch.utils.data import DataLoader
from torch_brain.batching import collate
from torch_brain.datasets import (
    NestedDataset,
    PerichMillerPopulation2018,
    AllenVisualCodingOphys2016,
    KlinzingSleepDS005555,
)
from torch_brain.samplers import RandomFixedWindowSampler
from torch_brain.transforms import UnitDropout

root = "data/processed"
dataset = NestedDataset(
    {
        "perich": PerichMillerPopulation2018(root, transform=UnitDropout()),
        "allen": AllenVisualCodingOphys2016(root),
        "klinzing": KlinzingSleepDS005555(root, split_type="intrasession"),
    },
    transform=my_input_fn,  # your function: sample -> model inputs
)
sampler = RandomFixedWindowSampler(
    sampling_intervals=dataset.get_sampling_intervals("train"),
    window_length=2.0,
)
loader = DataLoader(
    dataset, sampler=sampler, collate_fn=collate, batch_size=4, num_workers=8
)

for batch in loader:  # plain PyTorch from here on
    loss = loss_fn(model(batch), batch["target"])
    loss.backward()
    optimizer.step()`;

const POINTS = [
  <>
    <C>NestedDataset</C> names recordings like <C>"perich/c_20160914_…"</C>, so
    one sampler spans every dataset.
  </>,
  <>
    Each dataset can have its own transforms (like <C>UnitDropout</C>), plus a
    shared one that builds your model's inputs.
  </>,
  <>
    <C>collate</C> batches samples of different lengths, by padding or chaining
    them (see <C>torch_brain.batching</C>).
  </>,
  <>
    Worker processes, prefetching and pinned memory all come from PyTorch's own{" "}
    <C>DataLoader</C>.
  </>,
];

function PipelineDemo() {
  const [nearRef, near] = useInView<HTMLDivElement>({
    once: true,
    rootMargin: "600px",
  });
  const [viewRef, animate, reduced] = useShouldAnimate<HTMLDivElement>({
    threshold: 0.25,
  });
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
  const [compact, setCompact] = useState(false);

  const measure = useCallback(() => {
    const c = containerRef.current;
    if (!c) return;
    const base = c.getBoundingClientRect();
    const center = (el: HTMLElement | null | undefined): Point | null => {
      if (!el) return null;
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
    setCompact(base.width < 900);
  }, []);

  useEffect(() => {
    const c = containerRef.current;
    if (!c) return;
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(c);
    return () => observer.disconnect();
  }, [measure, sessions]);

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
  ) : (
    <span className="block">&nbsp;</span>
  );

  return (
    <Section
      id="multi-dataset"
      eyebrow="Multi-dataset training"
      title="Many labs and modalities. One DataLoader."
      lead={
        <>
          Wrap datasets from different labs, species and recording modalities in
          a <C>NestedDataset</C>, then train one model on all of them with the
          same sampler and data loader. Everything after the <C>DataLoader</C>{" "}
          is plain PyTorch.
        </>
      }
    >
      <div ref={nearRef}>
        <Reveal>
          <div
            ref={viewRef}
            className="rounded-2xl border border-white/10 bg-white/[0.02] p-3 sm:p-5"
          >
            <div ref={containerRef} className="relative">
              <div className="flex flex-col items-stretch lg:flex-row lg:items-center">
                {/* everything the DataLoader drives */}
                <div className="relative flex flex-col items-stretch rounded-2xl border border-dashed border-red-300/30 px-3 pt-8 pb-3 lg:flex-1 lg:flex-row lg:items-center lg:justify-center">
                  <div className="absolute top-2.5 left-3 font-mono text-[11px] text-red-300/80">
                    torch.utils.data.DataLoader
                  </div>

                  {/* datasets */}
                  <div className="w-full rounded-xl border border-white/10 bg-[#121212] p-3 lg:max-w-[360px] lg:min-w-[260px] lg:flex-1">
                    <div className="flex items-center justify-between gap-2 font-mono text-xs">
                      <span className="text-sky-300">NestedDataset</span>
                      <span className="text-gray-500">
                        3 datasets · 7 recordings
                      </span>
                    </div>
                    <div className="mt-2 rounded-md border border-irregular/25 bg-irregular/[0.05] px-2 py-1.5 font-mono text-[10px] leading-4">
                      <div className="text-irregular">
                        RandomFixedWindowSampler
                      </div>
                      <div className="flex min-w-0 text-gray-400">
                        <span className="shrink-0 text-sky-300">
                          DatasetIndex
                        </span>
                        (
                        <span className="truncate text-amber-200">
                          {picked
                            ? `"${DATASETS[picked.ds].key}/${DATASETS[picked.ds].sessions[picked.sess]}"`
                            : '"…"'}
                        </span>
                        <span className="shrink-0">
                          , {picked ? picked.start.toFixed(2) : "…"},{" "}
                          {picked ? (picked.start + WINDOW).toFixed(2) : "…"})
                        </span>
                      </div>
                    </div>
                    {DATASETS.map((d, ds) => (
                      <div key={d.key} className="mt-3">
                        <div className="flex min-w-0 items-baseline gap-2 font-mono text-[11px]">
                          <span style={{ color: d.color }}>"{d.key}"</span>
                          <span className="truncate text-gray-500">
                            {d.cls}
                          </span>
                        </div>
                        <div className="mt-1.5 flex gap-1.5">
                          {d.sessions.map((s, sess) => {
                            const on =
                              picked?.ds === ds && picked.sess === sess;
                            return (
                              <div
                                key={s}
                                ref={(el) => {
                                  sessionEls.current[`${ds}-${sess}`] = el;
                                }}
                                title={s}
                                className="flex h-8 flex-1 items-center justify-center rounded-md border font-mono text-[10px] transition-[background-color,border-color,color] duration-300"
                                style={{
                                  borderColor: on
                                    ? d.color
                                    : "rgba(255,255,255,0.1)",
                                  background: on
                                    ? withAlpha(d.color, 0.2)
                                    : "rgba(255,255,255,0.02)",
                                  color: on ? d.color : "#6b7280",
                                }}
                              >
                                {d.label} {sess + 1}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>

                  <FlowArrow />
                  <StageBox
                    title="transform"
                    color="#67e8f9"
                    subtitle={transformLabel}
                    slotRef={(el) => {
                      stageEls.current.transform = el;
                    }}
                  />
                  <FlowArrow />
                  <StageBox
                    title="collate"
                    color="#fdba74"
                    subtitle={
                      <>
                        batch_size={BATCH}
                        <span className="block">
                          {Math.min(
                            BATCH,
                            pipe.cards.filter((c) => c.stage === "collate")
                              .length,
                          )}{" "}
                          / {BATCH}
                        </span>
                      </>
                    }
                    slotRef={(el) => {
                      stageEls.current.collate = el;
                    }}
                  />
                </div>

                <FlowArrow />

                {/* model */}
                <div className="flex w-full flex-col items-center rounded-xl border border-flame/40 bg-flame/[0.06] p-4 lg:w-[132px] lg:shrink-0">
                  <div className="font-mono text-sm text-flame">model</div>
                  <div className="text-center text-[11px] text-gray-400">
                    any torch.nn.Module
                  </div>
                  <div
                    ref={(el) => {
                      stageEls.current.model = el;
                    }}
                    className="relative mt-3 flex size-20 items-center justify-center rounded-full border border-flame/50 bg-[#1a120c]"
                  >
                    <span
                      key={pipe.step}
                      className="absolute inset-0 animate-pulse-ring rounded-full"
                    />
                    <img src="/images/torchbrain.svg" alt="" className="h-11" />
                  </div>
                  <div className="mt-3 font-mono text-xs text-gray-400">
                    step{" "}
                    <span className="text-white tabular-nums">{pipe.step}</span>
                  </div>
                </div>
              </div>

              {anchors &&
                pipe.cards.map((card) => (
                  <SampleCard
                    key={card.id}
                    card={card}
                    anchors={anchors}
                    compact={compact}
                  />
                ))}
            </div>
          </div>
        </Reveal>

        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.65fr)]">
          <Reveal>
            <Code title="train.py" code={CODE} />
          </Reveal>
          <Reveal delay={120}>
            <ul className="flex flex-col gap-4 lg:pt-2">
              {POINTS.map((p, i) => (
                <li key={i} className="flex gap-3 text-gray-300">
                  <i
                    className="fa-solid fa-check mt-1.5 text-sm text-flame"
                    aria-hidden
                  ></i>
                  <span>{p}</span>
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </div>
    </Section>
  );
}

export default PipelineDemo;
