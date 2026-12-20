import { useCallback, useEffect, useMemo, useRef } from "react";
import Code from "../components/Code";
import { C, Eyebrow, Lead, Slide, Title } from "../components/Section";
import { COLORS, withAlpha } from "../lib/colors";
import {
  setupCanvas,
  useAnimationFrame,
  useElementWidth,
  useInView,
  useMediaQuery,
  usePageVisible,
  TALL,
  usePrefersReducedMotion,
} from "../lib/hooks";
import { hash2, mulberry32, uniform, valueNoise } from "../lib/random";

/* -------------------------------------------------------------------------- */
/* The datasets on the wall                                                   */
/* -------------------------------------------------------------------------- */

type Kind = "spikes" | "calcium" | "ieeg";

interface Group {
  id: string; // brainset id
  cls: string; // Dataset class
  modality: string;
  kind: Kind;
  strips: number; // recordings drawn (not a claim about the dataset's size)
  len: [number, number]; // recording length range, as a fraction of the wall
  args?: string;
}

const GROUPS: Group[] = [
  {
    id: "perich_miller_population_2018",
    cls: "PerichMillerPopulation2018",
    modality: "spiking",
    kind: "spikes",
    strips: 14,
    len: [0.4, 0.82],
  },
  {
    id: "churchland_shenoy_neural_2012",
    cls: "ChurchlandShenoyNeural2012",
    modality: "spiking",
    kind: "spikes",
    strips: 7,
    len: [0.55, 1],
  },
  {
    id: "odoherty_sabes_nonhuman_2017",
    cls: "OdohertySabesNonhuman2017",
    modality: "spiking",
    kind: "spikes",
    strips: 10,
    len: [0.3, 0.7],
  },
  {
    id: "allen_visual_coding_ophys_2016",
    cls: "AllenVisualCodingOphys2016",
    modality: "calcium imaging",
    kind: "calcium",
    strips: 9,
    len: [0.7, 1],
  },
  {
    id: "kochi_visualnaming_ds006914",
    cls: "KochiVisualNamingDS006914",
    modality: "iEEG",
    kind: "ieeg",
    strips: 6,
    len: [0.45, 0.75],
    args: ', split_type="intrasession"',
  },
];

const KIND_COLOR: Record<Kind, string> = {
  spikes: COLORS.irregular, // IrregularTimeSeries
  calcium: COLORS.regular, // RegularTimeSeries
  ieeg: COLORS.regular, // RegularTimeSeries
};

const BATCH = 32;
const SPAWN_S = 0.27; // a new window every this many seconds
const GROW_S = 0.22; // a window opens on its recording
const LIFT_S = 0.12; // ... then its crop leaves
const FLY_S = 1.05; // ... and travels to its slot
const GLOW_S = 2.6; // the picked window stays marked this long
const FULL_HOLD_S = 0.45; // a full batch waits this long
const FLUSH_S = 0.75; // ... then moves into the model

/* -------------------------------------------------------------------------- */
/* Geometry                                                                   */
/* -------------------------------------------------------------------------- */

interface Strip {
  group: number;
  kind: Kind;
  y: number;
  len: number; // px
  seed: number;
}

interface Geometry {
  w: number;
  h: number;
  wallW: number;
  stripH: number;
  strips: Strip[];
  labels: { y: number; group: Group }[];
  axisY: number;
  winW: number;
  batchX: number;
  batchW: number;
  slotH: number;
  slotY: (k: number) => number;
  batchTop: number;
  batchBottom: number;
  modelX: number;
  modelW: number;
  modelY: number;
  modelH: number;
  font: number;
}

function computeGeometry(w: number, h: number): Geometry {
  const compact = w < 520;
  const font = compact ? 10 : 11;
  const labelH = compact ? 17 : 19;
  const groupGap = compact ? 8 : 11;
  const axisH = 22;
  const wallW = Math.round(w * (compact ? 0.6 : 0.6));
  const numStrips = GROUPS.reduce((n, g) => n + g.strips, 0);
  const avail = h - GROUPS.length * (labelH + groupGap) - axisH + groupGap;
  const pitch = avail / numStrips;
  const stripH = Math.max(3, Math.round(pitch * 0.66));

  const rng = mulberry32(7);
  const strips: Strip[] = [];
  const labels: Geometry["labels"] = [];
  let y = 0;
  GROUPS.forEach((g, gi) => {
    labels.push({ y, group: g });
    y += labelH;
    for (let i = 0; i < g.strips; i++) {
      strips.push({
        group: gi,
        kind: g.kind,
        y: Math.round(y + (pitch - stripH) / 2),
        len: Math.round(wallW * uniform(rng, g.len[0], g.len[1])),
        seed: gi * 100 + i,
      });
      y += pitch;
    }
    y += groupGap;
  });
  const axisY = Math.round(y - groupGap + 6);

  const batchW = Math.round(w * (compact ? 0.17 : 0.15));
  const batchX = Math.round(w * (compact ? 0.69 : 0.72));
  const batchTop = labels[0].y + labelH;
  const batchBottom = axisY - 6;
  const slotPitch = (batchBottom - batchTop) / BATCH;
  const slotH = Math.max(3, Math.floor(slotPitch * 0.7));
  const modelW = Math.max(26, Math.round(w * 0.065));
  const modelX = w - modelW - 1;
  const modelH = Math.round((batchBottom - batchTop) * 0.36);
  return {
    w,
    h,
    wallW,
    stripH,
    strips,
    labels,
    axisY,
    winW: Math.max(9, Math.round(wallW * 0.034)),
    batchX,
    batchW,
    slotH,
    slotY: (k) =>
      Math.round(batchTop + k * slotPitch + (slotPitch - slotH) / 2),
    batchTop,
    batchBottom,
    modelX,
    modelW,
    modelY: Math.round((batchTop + batchBottom - modelH) / 2),
    modelH,
    font,
  };
}

/* -------------------------------------------------------------------------- */
/* Drawing the data                                                           */
/* -------------------------------------------------------------------------- */

/** Draw a recording's (or a crop's) signal in a box, as its data type. */
function drawSignal(
  ctx: CanvasRenderingContext2D,
  kind: Kind,
  seed: number,
  x: number,
  y: number,
  w: number,
  h: number,
  alpha: number,
  // time offset into the signal, in px, so that a crop shows the same
  // stretch of data as the recording it came from
  offset = 0,
) {
  const color = KIND_COLOR[kind];
  if (w < 1 || h < 1) return;
  if (kind === "spikes") {
    ctx.fillStyle = withAlpha(color, alpha);
    const rows = h >= 6 ? 2 : 1;
    const rowH = h / rows;
    for (let r = 0; r < rows; r++) {
      const x0 = Math.floor(offset);
      for (let i = x0; i < x0 + w; i++) {
        const burst = 0.5 + 0.5 * valueNoise(i * 0.05, seed * 7 + r);
        if (hash2(seed * 131 + r, i) < 0.12 + 0.3 * burst * burst) {
          ctx.fillRect(
            Math.round(x + i - offset),
            Math.round(y + r * rowH),
            1,
            Math.max(1, Math.round(rowH - (rows > 1 ? 1 : 0))),
          );
        }
      }
    }
    return;
  }
  ctx.strokeStyle = withAlpha(color, alpha);
  ctx.lineWidth = 1;
  ctx.beginPath();
  const step = 1;
  for (let i = 0; i <= w; i += step) {
    const t = offset + i;
    let v: number;
    if (kind === "calcium") {
      // sparse transients: fast rise, slow decay
      v = 0.08;
      for (let k = Math.floor(t / 26) - 3; k <= Math.floor(t / 26); k++) {
        if (hash2(seed * 17 + 3, k) > 0.45) continue;
        const te = (k + hash2(seed * 17 + 4, k)) * 26;
        const dt = t - te;
        if (dt < 0) continue;
        v +=
          (0.5 + 0.5 * hash2(seed, k)) *
          Math.exp(-dt / 22) *
          Math.min(1, dt / 3);
      }
      v = Math.min(1, v);
    } else {
      v =
        0.5 +
        0.28 * valueNoise(t * 0.09, seed * 5 + 1) +
        0.2 * valueNoise(t * 0.55, seed * 5 + 2);
    }
    const py = y + h - 0.5 - v * (h - 1);
    if (i === 0) ctx.moveTo(x + i, py);
    else ctx.lineTo(x + i, py);
  }
  ctx.stroke();
}

/** The wall of recordings, without anything that moves. */
function drawWall(
  ctx: CanvasRenderingContext2D,
  g: Geometry,
  alpha: number,
  withChrome: boolean,
) {
  ctx.clearRect(0, 0, g.w, g.h);
  for (const s of g.strips) {
    if (withChrome) {
      ctx.fillStyle = "rgba(255,255,255,0.045)";
      ctx.fillRect(0, s.y, s.len, g.stripH);
    }
    drawSignal(ctx, s.kind, s.seed, 0, s.y, s.len, g.stripH, alpha);
  }
  if (!withChrome) return;

  ctx.textBaseline = "alphabetic";
  ctx.font = `${g.font}px 'JetBrains Mono', monospace`;
  for (const { y, group } of g.labels) {
    ctx.textAlign = "left";
    ctx.fillStyle = "#d1d5db";
    ctx.fillText(group.id, 0, y + g.font + 1);
    const idW = ctx.measureText(group.id + "  ").width;
    ctx.fillStyle = withAlpha(KIND_COLOR[group.kind], 0.95);
    if (idW + ctx.measureText(group.modality).width < g.wallW + 40)
      ctx.fillText(group.modality, idW, y + g.font + 1);
  }

  // time axis, shared by every recording
  ctx.fillStyle = "rgba(255,255,255,0.22)";
  ctx.fillRect(0, g.axisY, g.wallW, 1);
  ctx.fillRect(0, g.axisY, 1, 4);
  ctx.fillStyle = "#6b7280";
  ctx.fillText("0", 0, g.axisY + 15);
  ctx.textAlign = "right";
  ctx.fillText("time in each recording", g.wallW, g.axisY + 15);
}

/* -------------------------------------------------------------------------- */
/* The animation                                                              */
/* -------------------------------------------------------------------------- */

interface Sample {
  strip: number;
  x: number; // window position on its strip
  slot: number;
  t0: number; // when it was picked
  batch: number;
}

interface Sim {
  t: number;
  nextSpawn: number;
  samples: Sample[];
  batch: number; // index of the batch being filled
  filled: number; // slots claimed in this batch
  flushAt: number | null; // when the last full batch started moving
  flushBatch: number;
  steps: number;
  rng: () => number;
}

function newSim(): Sim {
  return {
    t: 0,
    nextSpawn: 0.4,
    samples: [],
    batch: 0,
    filled: 0,
    flushAt: null,
    flushBatch: -1,
    steps: 0,
    rng: mulberry32(2024),
  };
}

const easeInOut = (p: number) =>
  p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

function pickWindow(sim: Sim, g: Geometry): { strip: number; x: number } {
  // Like a random sampler over all recordings: proportional to length.
  const total = g.strips.reduce((n, s) => n + Math.max(0, s.len - g.winW), 0);
  let r = sim.rng() * total;
  for (let i = 0; i < g.strips.length; i++) {
    const room = Math.max(0, g.strips[i].len - g.winW);
    if (r < room) return { strip: i, x: Math.round(r) };
    r -= room;
  }
  return { strip: 0, x: 0 };
}

function step(sim: Sim, g: Geometry, dt: number) {
  sim.t += dt;
  const t = sim.t;
  const arrive = GROW_S + LIFT_S + FLY_S;

  // Spawn new windows while the batch has free slots.
  while (t >= sim.nextSpawn && sim.filled < BATCH) {
    const { strip, x } = pickWindow(sim, g);
    sim.samples.push({
      strip,
      x,
      slot: sim.filled,
      t0: sim.nextSpawn,
      batch: sim.batch,
    });
    sim.filled++;
    sim.nextSpawn += SPAWN_S * (0.75 + 0.5 * sim.rng());
  }

  // Once every sample of the batch has landed, send it to the model.
  if (sim.filled >= BATCH) {
    const last = sim.samples[sim.samples.length - 1];
    if (t >= last.t0 + arrive + FULL_HOLD_S) {
      sim.flushAt = t;
      sim.flushBatch = sim.batch;
      sim.batch++;
      sim.filled = 0;
      sim.nextSpawn = Math.max(sim.nextSpawn, t + 0.05);
    }
  }
  if (sim.flushAt !== null && t >= sim.flushAt + FLUSH_S) {
    sim.steps++;
    sim.samples = sim.samples.filter((s) => s.batch !== sim.flushBatch);
    sim.flushAt = null;
  }
}

function drawFrame(
  ctx: CanvasRenderingContext2D,
  g: Geometry,
  sim: Sim,
  dim: HTMLCanvasElement,
  bright: HTMLCanvasElement,
  dpr: number,
) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.drawImage(dim, 0, 0);
  ctx.restore();

  const t = sim.t;
  const slotX = g.batchX;

  // Empty slots: their place is fixed from the first frame.
  ctx.fillStyle = "rgba(255,255,255,0.05)";
  for (let k = 0; k < BATCH; k++) {
    ctx.fillRect(slotX, g.slotY(k), g.batchW, g.slotH);
  }

  // Batch frame and labels.
  ctx.strokeStyle = "rgba(255,255,255,0.16)";
  ctx.lineWidth = 1;
  ctx.strokeRect(
    slotX - 5.5,
    g.batchTop - 5.5,
    g.batchW + 11,
    g.batchBottom - g.batchTop + 11,
  );

  // Batch -> model.
  const midY = Math.round((g.batchTop + g.batchBottom) / 2) + 0.5;
  ctx.strokeStyle = "rgba(255,255,255,0.28)";
  ctx.beginPath();
  ctx.moveTo(slotX + g.batchW + 6, midY);
  ctx.lineTo(g.modelX - 3, midY);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(g.modelX - 7, midY - 3.5);
  ctx.lineTo(g.modelX - 3, midY);
  ctx.lineTo(g.modelX - 7, midY + 3.5);
  ctx.stroke();

  // Model box: brightens briefly as a batch goes in.
  const flushP =
    sim.flushAt === null ? 0 : clamp01((t - sim.flushAt) / FLUSH_S);
  const pulse = sim.flushAt === null ? 0 : Math.sin(Math.PI * flushP);
  ctx.strokeStyle = `rgba(255,255,255,${0.3 + 0.5 * pulse})`;
  ctx.fillStyle = `rgba(255,255,255,${0.03 + 0.05 * pulse})`;
  ctx.fillRect(g.modelX, g.modelY, g.modelW, g.modelH);
  ctx.strokeRect(g.modelX + 0.5, g.modelY + 0.5, g.modelW - 1, g.modelH - 1);

  // Picked windows on the wall, fading after their crop has left.
  for (const s of sim.samples) {
    const age = t - s.t0;
    if (age < 0 || age > GLOW_S) continue;
    const strip = g.strips[s.strip];
    const grow = easeInOut(clamp01(age / GROW_S));
    const fade = 1 - clamp01((age - GROW_S - LIFT_S - 0.6) / (GLOW_S - 1.2));
    const w = g.winW * grow;
    const x = s.x + (g.winW - w) / 2;
    const y = strip.y - 2;
    const h = g.stripH + 4;
    // the data under the window, at full strength
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.drawImage(
      bright,
      Math.round(x * dpr),
      Math.round(strip.y * dpr),
      Math.max(1, Math.round(w * dpr)),
      Math.round(g.stripH * dpr),
      x,
      strip.y,
      Math.max(1, w),
      g.stripH,
    );
    ctx.restore();
    ctx.fillStyle = `rgba(255,255,255,${0.1 * fade})`;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = `rgba(255,255,255,${0.9 * fade})`;
    ctx.strokeRect(
      Math.round(x) + 0.5,
      y + 0.5,
      Math.max(0, Math.round(w) - 1),
      h - 1,
    );
  }

  // Crops in flight, and crops in the batch.
  for (const s of sim.samples) {
    const age = t - s.t0 - GROW_S - LIFT_S;
    if (age < 0) continue;
    const strip = g.strips[s.strip];
    const p = easeInOut(clamp01(age / FLY_S));
    const x0 = s.x;
    const y0 = strip.y;
    const x1 = slotX;
    const y1 = g.slotY(s.slot);
    // cubic path: leave to the right, arrive from the left
    const dx = x1 - x0;
    const bx = (u: number) => {
      const a = x0,
        b = x0 + dx * 0.5,
        c = x1 - dx * 0.3,
        d = x1;
      const v = 1 - u;
      return (
        v * v * v * a + 3 * v * v * u * b + 3 * v * u * u * c + u * u * u * d
      );
    };
    const by = (u: number) => {
      const v = 1 - u;
      return (
        v * v * v * y0 +
        3 * v * v * u * y0 +
        3 * v * u * u * y1 +
        u * u * u * y1
      );
    };
    const w = g.winW + (g.batchW - g.winW) * p;
    const h = g.stripH + (g.slotH - g.stripH) * p;
    let x = bx(p);
    let y = by(p);

    // the path itself, faint, while in flight
    if (p > 0 && p < 1) {
      ctx.strokeStyle = `rgba(255,255,255,${0.1 * Math.sin(Math.PI * p)})`;
      ctx.beginPath();
      for (let u = 0; u <= p; u += 0.04) {
        const px = bx(u) + w / 2;
        const py = by(u) + h / 2;
        if (u === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    // a full batch is drawn into the model: each sample keeps its row
    let alpha = 1;
    let fw = w;
    let fh = h;
    if (sim.flushAt !== null && s.batch === sim.flushBatch) {
      const f = easeInOut(flushP);
      const tx = g.modelX + 3;
      const ty = g.modelY + 3 + (s.slot / BATCH) * (g.modelH - 6);
      const tw = g.modelW - 6;
      const th = Math.max(1, (g.modelH - 6) / BATCH - 1);
      x = slotX + (tx - slotX) * f;
      y = y1 + (ty - y1) * f;
      fw = w + (tw - w) * f;
      fh = h + (th - h) * f;
      alpha = 1 - clamp01((f - 0.55) / 0.45);
    }

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "rgba(13,13,14,0.9)";
    ctx.fillRect(x, y, fw, fh);
    drawSignal(ctx, strip.kind, strip.seed, x, y, fw, fh, 1, s.x);
    ctx.restore();
  }
}

/* -------------------------------------------------------------------------- */
/* The diagram                                                                */
/* -------------------------------------------------------------------------- */

function DatasetWall() {
  const [wrapRef, width] = useElementWidth<HTMLDivElement>();
  const [viewRef, inView] = useInView<HTMLDivElement>({ threshold: 0.2 });
  const pageVisible = usePageVisible();
  const reduced = usePrefersReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const layers = useRef<{
    dim: HTMLCanvasElement;
    bright: HTMLCanvasElement;
    dpr: number;
  } | null>(null);
  const simRef = useRef<Sim>(newSim());
  const tall = useMediaQuery(TALL);
  const height = width < 520 ? 420 : tall ? 590 : 480;
  const geo = useMemo(
    () => (width === 0 ? null : computeGeometry(width, height)),
    [width, height],
  );

  // Build the static layers and draw a first frame.
  useEffect(() => {
    if (!geo || !canvasRef.current) return;
    let cancelled = false;
    const build = () => {
      if (cancelled || !canvasRef.current) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const make = (alpha: number, chrome: boolean) => {
        const c = document.createElement("canvas");
        const ctx = setupCanvas(c, geo.w, geo.h);
        if (ctx) drawWall(ctx, geo, alpha, chrome);
        return c;
      };
      layers.current = { dim: make(0.5, true), bright: make(1, false), dpr };
      ctxRef.current = setupCanvas(canvasRef.current, geo.w, geo.h);
      const sim = simRef.current;
      if (reduced) {
        // A still: one batch, gathered from all over the wall.
        const still = newSim();
        for (let k = 0; k < BATCH; k++) {
          const { strip, x } = pickWindow(still, geo);
          still.samples.push({ strip, x, slot: k, t0: 0, batch: 0 });
        }
        still.t = GROW_S + LIFT_S + FLY_S + 0.3;
        simRef.current = still;
      } else if (sim.t === 0) {
        // Start mid-stream, so the first frame already shows the idea.
        for (let i = 0; i < 70; i++) step(sim, geo, 0.1);
      }
      if (ctxRef.current)
        drawFrame(
          ctxRef.current,
          geo,
          simRef.current,
          layers.current.dim,
          layers.current.bright,
          dpr,
        );
    };
    document.fonts.ready.then(build);
    return () => {
      cancelled = true;
    };
  }, [geo, reduced]);

  const onFrame = useCallback(
    (dt: number) => {
      const L = layers.current;
      if (!geo || !L || !ctxRef.current) return;
      step(simRef.current, geo, dt);
      drawFrame(ctxRef.current, geo, simRef.current, L.dim, L.bright, L.dpr);
    },
    [geo],
  );
  useAnimationFrame(onFrame, !!geo && inView && pageVisible && !reduced);

  const g = geo;
  return (
    <div ref={viewRef}>
      <div className="flex items-baseline justify-between gap-4 border-b border-white/[0.1] pb-2 font-mono text-[11px] text-gray-500 sm:text-xs">
        <span>
          <span className="text-gray-300">NestedDataset</span> · one sampler
          over every recording
        </span>
        <span className="hidden sm:inline">
          <span className="text-gray-300">batch_size=32</span>
        </span>
      </div>
      <div
        ref={wrapRef}
        className="relative mt-4"
        style={{ height: g?.h ?? 480 }}
      >
        <canvas ref={canvasRef} aria-hidden className="absolute inset-0" />
        {g && (
          <>
            <div
              className="absolute font-mono text-[11px] leading-none text-gray-400"
              style={{ left: g.batchX - 5, top: g.labels[0].y }}
            >
              batch
            </div>
            <div
              className="absolute flex items-center justify-center font-mono text-[11px] text-gray-300 [writing-mode:vertical-rl]"
              style={{
                left: g.modelX,
                top: g.modelY,
                width: g.modelW,
                height: g.modelH,
              }}
            >
              model
            </div>
            <div
              className="absolute font-mono text-[11px] leading-none text-gray-500"
              style={{ left: g.batchX - 5, top: g.axisY + 5 }}
            >
              collate
            </div>
          </>
        )}
        <p className="sr-only">
          An animation: windows of equal length are picked at random from
          recordings of five datasets (spiking, calcium imaging and iEEG), and
          each one is added to a batch of 32 that then goes to the model.
        </p>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Section                                                                    */
/* -------------------------------------------------------------------------- */

const CODE = `root = "data/processed"
dataset = NestedDataset([
${GROUPS.map((g) => `    ${g.cls}(root${g.args ?? ""}),`).join("\n")}
], transform=transform)
sampler = RandomFixedWindowSampler(
    sampling_intervals=dataset.get_sampling_intervals("train"),
    window_length=1.0,
)
loader = DataLoader(
    dataset, sampler=sampler, batch_size=32, collate_fn=collate
)`;

function PipelineDemo() {
  return (
    <Slide id="multi-dataset">
      <div className="grid grid-cols-1 gap-x-12 gap-y-10 md:grid-cols-[minmax(0,11fr)_minmax(0,13fr)] md:items-center">
        <div>
          <Eyebrow>Multi-dataset training</Eyebrow>
          <Title>Train on many datasets with one DataLoader.</Title>
          <Lead className="mt-4">
            <C>NestedDataset</C> wraps several datasets into one, prefixing each
            recording id with its dataset's name. The same sampler and{" "}
            <C>DataLoader</C> then draw windows from every recording at once,
            across labs and modalities.
          </Lead>
          <Code code={CODE} className="mt-6" marks={["NestedDataset"]} />
        </div>
        <DatasetWall />
      </div>
    </Slide>
  );
}

export default PipelineDemo;
