import { useCallback, useEffect, useMemo, useRef } from "react";
import { Reveal, Section } from "../components/Section";
import { COLORS, withAlpha } from "../lib/colors";
import {
  setupCanvas,
  useAnimationFrame,
  useGrowingVisual,
  useShouldAnimate,
} from "../lib/hooks";
import { hash2, valueNoise } from "../lib/random";

/* -------------------------------------------------------------------------- */
/* A live-looking stream of several modalities                               */
/* -------------------------------------------------------------------------- */

const SPAN = 9; // seconds across the full width
const PERIOD = 2.3; // seconds between trial starts
const NUM_UNITS = 18;

interface Lane {
  name: string;
  type: string;
  color: string;
  h: [number, number]; // height on [mobile, desktop]
}

const LANES: Lane[] = [
  {
    name: "spikes",
    type: "IrregularTimeSeries",
    color: COLORS.spikes,
    h: [34, 58],
  },
  {
    name: "calcium",
    type: "RegularTimeSeries",
    color: COLORS.calcium,
    h: [20, 34],
  },
  { name: "eeg", type: "RegularTimeSeries", color: COLORS.eeg, h: [20, 34] },
  { name: "emg", type: "RegularTimeSeries", color: COLORS.emg, h: [20, 30] },
  {
    name: "behavior",
    type: "RegularTimeSeries",
    color: COLORS.behavior,
    h: [18, 30],
  },
  { name: "trials", type: "Interval", color: COLORS.interval, h: [10, 12] },
];
const GAP: [number, number] = [6, 12]; // between lanes, on [mobile, desktop]

/** Hand velocity: a reach and a return movement per trial. */
function velocity(t: number): [number, number] {
  const k = Math.floor(t / PERIOD);
  let vx = 0;
  let vy = 0;
  for (let j = k - 1; j <= k + 1; j++) {
    const angle = Math.floor(hash2(j, 3) * 8) * (Math.PI / 4);
    const c = j * PERIOD + 0.95;
    const z1 = (t - c) / 0.13;
    const z2 = (t - c - 0.55) / 0.15;
    const b = Math.exp(-0.5 * z1 * z1) - 0.5 * Math.exp(-0.5 * z2 * z2);
    vx += b * Math.cos(angle);
    vy += b * Math.sin(angle);
  }
  return [vx, vy];
}

function calcium(t: number, cell: number): number {
  const slot = 0.5;
  let v = 0;
  for (let s = Math.floor((t - 4) / slot); s <= Math.floor(t / slot); s++) {
    if (hash2(cell * 31 + 5, s) > 0.16) continue;
    const te = (s + hash2(cell * 31 + 6, s)) * slot;
    const dt = t - te;
    if (dt < 0) continue;
    const amp = 0.45 + 0.55 * hash2(cell * 31 + 7, s);
    v += amp * (1 - Math.exp(-dt / 0.08)) * Math.exp(-dt / 0.8);
  }
  return v;
}

function eeg(t: number, ch: number): number {
  return (
    0.6 * valueNoise(t * 1.8, 11 + ch) +
    0.28 *
      Math.sin(2 * Math.PI * 10.2 * t + ch) *
      (0.6 + 0.4 * valueNoise(t * 0.7, 21 + ch)) +
    0.22 * valueNoise(t * 45, 31 + ch)
  );
}

const EMG_RATE = 240; // samples per second, as drawn

/** EMG: broadband noise, whose envelope leads the movement it drives. */
function emg(t: number, muscle: number): number {
  const [vx, vy] = velocity(t + 0.06);
  const pref = 0.6 + muscle * Math.PI; // two opposing muscles
  const drive = Math.max(0, vx * Math.cos(pref) + vy * Math.sin(pref));
  const envelope = 0.06 + 0.9 * Math.min(1, drive * 1.4);
  const i = Math.floor(t * EMG_RATE);
  return envelope * (2 * hash2(muscle * 101 + 7, i) - 1);
}

/** The lane heights and gap, scaled up to fill spare height. */
function streamLayout(mobile: boolean, scale: number) {
  // Trials are thin bars, which look chunky when scaled as much as the rest.
  const heights = LANES.map(
    (l) =>
      l.h[mobile ? 0 : 1] *
      (l.name === "trials" ? Math.min(scale, 1.3) : scale),
  );
  const gap = GAP[mobile ? 0 : 1] * scale;
  const total = heights.reduce((a, b) => a + b, 0) + gap * (LANES.length - 1);
  return { heights, gap, total };
}
type StreamLayout = ReturnType<typeof streamLayout>;

function drawStream(
  ctx: CanvasRenderingContext2D,
  w: number,
  t: number,
  { heights, gap, total }: StreamLayout,
) {
  ctx.clearRect(0, 0, w, total);
  const t0 = t - SPAN;
  const x = (time: number) => ((time - t0) / SPAN) * w;

  // Line drawing with a soft glow underneath.
  const stroke = (pts: number[], color: string) => {
    for (const [width, alpha] of [
      [4, 0.13],
      [1.3, 0.95],
    ]) {
      ctx.beginPath();
      for (let i = 0; i < pts.length; i += 2) {
        if (i === 0) ctx.moveTo(pts[i], pts[i + 1]);
        else ctx.lineTo(pts[i], pts[i + 1]);
      }
      ctx.lineWidth = width;
      ctx.strokeStyle = withAlpha(color, alpha);
      ctx.stroke();
    }
  };
  ctx.lineJoin = "round";

  let y = 0;

  // Spikes: cosine-tuned units, binned at 10ms (deterministic in time).
  {
    const h = heights[0];
    const rowH = h / NUM_UNITS;
    const dt = 0.01;
    ctx.fillStyle = COLORS.spikes;
    for (let b = Math.floor(t0 / dt); b <= Math.ceil(t / dt); b++) {
      const [vx, vy] = velocity(b * dt + 0.08);
      const speed = Math.hypot(vx, vy);
      for (let u = 0; u < NUM_UNITS; u++) {
        const pref = (2 * Math.PI * u) / NUM_UNITS;
        const proj = Math.max(0, vx * Math.cos(pref) + vy * Math.sin(pref));
        const rate = 3 + 62 * Math.pow(proj, 1.5) + 4 * speed;
        if (hash2(u * 977 + 1, b) < rate * dt) {
          const ts = (b + hash2(u * 13 + 2, b)) * dt;
          ctx.globalAlpha = 0.55 + 0.45 * hash2(u, 99);
          ctx.fillRect(x(ts), y + u * rowH + rowH * 0.15, 1.5, rowH * 0.7);
        }
      }
    }
    ctx.globalAlpha = 1;
    y += h + gap;
  }

  // Calcium: three cells with slow transients.
  {
    const h = heights[1];
    const shades = [COLORS.calcium, "#2dd4bf", "#99f6e4"];
    for (let c = 0; c < 3; c++) {
      const pts: number[] = [];
      for (let i = Math.floor(t0 * 30); i <= Math.ceil(t * 30); i++) {
        const ts = i / 30;
        pts.push(
          x(ts),
          y + h - Math.min(1, calcium(ts, c) * 0.8) * (h - 2) - 1,
        );
      }
      stroke(pts, shades[c]);
    }
    y += h + gap;
  }

  // EEG: two channels.
  {
    const h = heights[2];
    for (let c = 0; c < 2; c++) {
      const pts: number[] = [];
      const mid = y + h * (c === 0 ? 0.32 : 0.7);
      for (let i = Math.floor(t0 * 110); i <= Math.ceil(t * 110); i++) {
        const ts = i / 110;
        pts.push(x(ts), mid - eeg(ts, c) * h * 0.3);
      }
      stroke(pts, c === 0 ? COLORS.eeg : "#f472b6");
    }
    y += h + gap;
  }

  // EMG: two muscles, each active when the hand moves its way.
  {
    const h = heights[3];
    for (let c = 0; c < 2; c++) {
      const pts: number[] = [];
      const mid = y + h * (c === 0 ? 0.3 : 0.72);
      for (
        let i = Math.floor(t0 * EMG_RATE);
        i <= Math.ceil(t * EMG_RATE);
        i++
      ) {
        const ts = i / EMG_RATE;
        pts.push(x(ts), mid - emg(ts, c) * h * 0.3);
      }
      stroke(pts, c === 0 ? COLORS.emg : "#fed7aa");
    }
    y += h + gap;
  }

  // Behavior: hand velocity (x and y).
  {
    const h = heights[4];
    for (let c = 0; c < 2; c++) {
      const pts: number[] = [];
      for (let i = Math.floor(t0 * 60); i <= Math.ceil(t * 60); i++) {
        const ts = i / 60;
        pts.push(x(ts), y + h / 2 - velocity(ts)[c] * h * 0.42);
      }
      stroke(pts, c === 0 ? COLORS.behavior : "#bae6fd");
    }
    y += h + gap;
  }

  // Trials: intervals.
  {
    const h = heights[5];
    ctx.fillStyle = withAlpha(COLORS.interval, 0.85);
    for (let k = Math.floor(t0 / PERIOD) - 1; k <= Math.ceil(t / PERIOD); k++) {
      const a = x(k * PERIOD + 0.35);
      const b = x(k * PERIOD + 1.75);
      ctx.beginPath();
      ctx.roundRect(a, y, b - a, h, 3);
      ctx.fill();
    }
  }
}

// How much taller than its base size the stream may grow, on [mobile, desktop].
const MAX_SCALE: [number, number] = [2, 1.8];
const isMobile = (width: number) => width > 0 && width < 640;

function SignalStream() {
  const { outerRef, outerStyle, visualRef, size } = useGrowingVisual<
    HTMLDivElement,
    HTMLDivElement
  >((w) => streamLayout(isMobile(w), MAX_SCALE[isMobile(w) ? 0 : 1]).total);
  const [viewRef, animate] = useShouldAnimate<HTMLDivElement>();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const timeRef = useRef(40);
  const { width, height } = size;
  const mobile = isMobile(width);
  const base = streamLayout(mobile, 1);
  const scale = Math.min(
    MAX_SCALE[mobile ? 0 : 1],
    Math.max(1, height / base.total),
  );
  const layout = useMemo(() => streamLayout(mobile, scale), [mobile, scale]);

  // (Re)size the canvas and draw a first frame.
  useEffect(() => {
    if (!canvasRef.current || width === 0) return;
    ctxRef.current = setupCanvas(canvasRef.current, width, layout.total);
    if (ctxRef.current)
      drawStream(ctxRef.current, width, timeRef.current, layout);
  }, [width, layout]);

  const onFrame = useCallback(
    (dt: number) => {
      timeRef.current += dt;
      if (ctxRef.current)
        drawStream(ctxRef.current, width, timeRef.current, layout);
    },
    [width, layout],
  );
  useAnimationFrame(onFrame, animate && width > 0);

  let y = 0;
  const labelTops = layout.heights.map((h) => {
    const top = y + h / 2;
    y += h + layout.gap;
    return top;
  });

  return (
    <div ref={outerRef} className="flex grow flex-col" style={outerStyle}>
      <Reveal className="flex grow flex-col">
        <div ref={viewRef} className="flex grow flex-col">
          <div
            ref={visualRef}
            className="relative grow"
            style={{ minHeight: base.total }}
          >
            <canvas
              ref={canvasRef}
              aria-hidden
              className="absolute inset-x-0 top-0 [mask-image:linear-gradient(90deg,transparent,#000_14%,#000_90%,transparent)]"
            />
            {LANES.map((lane, i) => (
              <div
                key={lane.name}
                className="absolute left-0 flex -translate-y-1/2 items-baseline gap-2 py-1 pr-8 font-mono text-[11px] sm:text-xs"
                style={{
                  top: labelTops[i],
                  background:
                    "linear-gradient(90deg, #0e0e0e calc(100% - 28px), transparent)",
                }}
              >
                <span style={{ color: lane.color }}>{lane.name}</span>
                <span className="hidden text-gray-500 sm:inline">
                  {lane.type}
                </span>
              </div>
            ))}
          </div>
        </div>
      </Reveal>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Section                                                                    */
/* -------------------------------------------------------------------------- */

interface Principle {
  /** A Font Awesome solid icon, e.g. `fa-bolt`. Empty when `logo` is set. */
  icon: string;
  /** An image to use instead of the icon, e.g. the PyTorch logo. */
  logo?: string;
  title: string;
  /** The id of the section that shows this principle in action. */
  section: string;
}

/** Our core principles, each linking to the section that shows it. */
const PRINCIPLES: Principle[] = [
  { icon: "fa-bolt", title: "Easy to use. Fast to run.", section: "lazy" },
  {
    icon: "fa-flask",
    title: "Built for research velocity",
    section: "samplers",
  },
  {
    icon: "",
    logo: "/images/pytorch.png",
    title: "PyTorch-native",
    section: "multi-dataset",
  },
];

/**
 * A principle's icon, in a soft glowing halo. A logo is drawn as a mask filled
 * with the accent color, so it matches the Font Awesome glyphs as one set.
 */
function Glyph({ p }: { p: Principle }) {
  return (
    // A bezel lit from the top (the gradient behind a 1px inset), then the halo.
    <span
      className="relative shrink-0 rounded-full bg-gradient-to-b from-flame/60 via-flame/15 to-white/5 p-px transition duration-300 motion-reduce:transition-none group-hover:from-flame group-hover:via-flame/40"
      aria-hidden
    >
      {/* the glow, which brightens on hover */}
      <span className="absolute -inset-1 rounded-full bg-flame/10 blur-lg transition duration-300 motion-reduce:transition-none group-hover:bg-flame/25" />
      <span
        className="relative grid size-10 place-items-center rounded-full bg-ink sm:size-12"
        style={{
          backgroundImage:
            "radial-gradient(circle at 50% 35%, rgb(251 146 60 / 0.28), rgb(251 146 60 / 0.05) 65%, transparent)",
        }}
      >
        {p.logo ? (
          <span
            className="h-[17px] w-[15px] bg-flame drop-shadow-[0_0_6px_rgb(251_146_60/0.7)] sm:h-5 sm:w-[17px]"
            style={{
              mask: `url(${p.logo}) center / contain no-repeat`,
              WebkitMask: `url(${p.logo}) center / contain no-repeat`,
            }}
          />
        ) : (
          <i
            className={`fa-solid ${p.icon} text-[17px] text-flame drop-shadow-[0_0_6px_rgb(251_146_60/0.7)] sm:text-xl`}
          ></i>
        )}
      </span>
    </span>
  );
}

/** The principles as a trio, each a glowing icon with a short bold title. */
function Principles() {
  return (
    <Reveal>
      <ul className="grid grid-cols-3 sm:gap-6">
        {PRINCIPLES.map((p) => (
          <li key={p.title}>
            <a
              href={`#${p.section}`}
              className="group flex flex-col items-center gap-2 text-center sm:gap-3 lg:flex-row lg:justify-center lg:gap-4 lg:text-left"
            >
              <Glyph p={p} />
              <span className="text-[13px]/tight font-semibold text-balance text-gray-100 transition group-hover:text-orange-200 sm:text-lg/tight lg:text-xl">
                {p.title}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </Reveal>
  );
}

function Intro() {
  return (
    <Section
      id="why"
      eyebrow="Why torch_brain"
      title={
        <>
          {/* one block per sentence, so each balances on its own lines */}
          <span className="block">Neural data is messy.</span>
          <span className="block">Train efficiently on all of it.</span>
        </>
      }
      lead={
        <>
          From one recording to thousands of hours across labs,{" "}
          <span className="font-mono text-white">torch_brain</span> turns all of
          it into training samples, efficiently.
        </>
      }
    >
      <SignalStream />

      <Principles />
    </Section>
  );
}

export default Intro;
