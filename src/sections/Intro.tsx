import { useCallback, useEffect, useRef } from "react";
import { C, Reveal, Section } from "../components/Section";
import { COLORS, withAlpha } from "../lib/colors";
import {
  setupCanvas,
  useAnimationFrame,
  useElementWidth,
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
    h: [58, 76],
  },
  {
    name: "calcium",
    type: "RegularTimeSeries",
    color: COLORS.calcium,
    h: [38, 46],
  },
  { name: "eeg", type: "RegularTimeSeries", color: COLORS.eeg, h: [38, 46] },
  {
    name: "behavior",
    type: "RegularTimeSeries",
    color: COLORS.behavior,
    h: [34, 42],
  },
  { name: "trials", type: "Interval", color: COLORS.interval, h: [12, 14] },
];
const GAP = 14;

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

function drawStream(
  ctx: CanvasRenderingContext2D,
  w: number,
  t: number,
  mobile: boolean,
) {
  const heights = LANES.map((l) => l.h[mobile ? 0 : 1]);
  const total = heights.reduce((a, b) => a + b, 0) + GAP * (LANES.length - 1);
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
    y += h + GAP;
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
    y += h + GAP;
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
    y += h + GAP;
  }

  // Behavior: hand velocity (x and y).
  {
    const h = heights[3];
    for (let c = 0; c < 2; c++) {
      const pts: number[] = [];
      for (let i = Math.floor(t0 * 60); i <= Math.ceil(t * 60); i++) {
        const ts = i / 60;
        pts.push(x(ts), y + h / 2 - velocity(ts)[c] * h * 0.42);
      }
      stroke(pts, c === 0 ? COLORS.behavior : "#bae6fd");
    }
    y += h + GAP;
  }

  // Trials: intervals.
  {
    const h = heights[4];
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

function SignalStream() {
  const [wrapRef, width] = useElementWidth<HTMLDivElement>();
  const [viewRef, animate] = useShouldAnimate<HTMLDivElement>();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const timeRef = useRef(40);
  const mobile = width > 0 && width < 640;
  const heights = LANES.map((l) => l.h[mobile ? 0 : 1]);
  const total = heights.reduce((a, b) => a + b, 0) + GAP * (LANES.length - 1);

  // (Re)size the canvas and draw a first frame.
  useEffect(() => {
    if (!canvasRef.current || width === 0) return;
    ctxRef.current = setupCanvas(canvasRef.current, width, total);
    if (ctxRef.current)
      drawStream(ctxRef.current, width, timeRef.current, mobile);
  }, [width, total, mobile]);

  const onFrame = useCallback(
    (dt: number) => {
      timeRef.current += dt;
      if (ctxRef.current)
        drawStream(ctxRef.current, width, timeRef.current, mobile);
    },
    [width, mobile],
  );
  useAnimationFrame(onFrame, animate && width > 0);

  let y = 0;
  const labelTops = heights.map((h) => {
    const top = y + h / 2;
    y += h + GAP;
    return top;
  });

  return (
    <div ref={viewRef} className="relative">
      <div ref={wrapRef} className="relative" style={{ height: total }}>
        <canvas
          ref={canvasRef}
          aria-hidden
          className="absolute inset-0 [mask-image:linear-gradient(90deg,transparent,#000_14%,#000_90%,transparent)]"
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
            <span className="hidden text-gray-500 sm:inline">{lane.type}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Section                                                                    */
/* -------------------------------------------------------------------------- */

const PILLARS = [
  {
    icon: "fa-bolt",
    title: "Efficient",
    body: (
      <>
        Only the time window and signals that a sample needs are read from disk.
      </>
    ),
  },
  {
    icon: "fa-sliders",
    title: "Flexible",
    body: (
      <>
        Change the window length, model inputs or architecture without
        reprocessing your data.
      </>
    ),
  },
  {
    icon: "fa-fire",
    title: "PyTorch-native",
    body: (
      <>
        Datasets and samplers plug into a standard <C>DataLoader</C>. Everything
        after it is plain PyTorch.
      </>
    ),
  },
];

function Intro() {
  return (
    <Section
      id="why"
      eyebrow="Why torch_brain"
      title={
        <>
          Neural data is messy.
          <br className="hidden sm:inline" /> Training on it shouldn't be.
        </>
      }
      lead={
        <>
          Recordings mix irregular spike times, signals sampled at different
          rates, behavior and annotated trials. The neurons and channels change
          from one session to the next.{" "}
          <span className="font-mono text-white">torch_brain</span> is the data
          layer between these recordings and PyTorch: it turns all of them into
          training samples, efficiently.
        </>
      }
    >
      <Reveal>
        <SignalStream />
      </Reveal>

      <div className="mt-14 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {PILLARS.map((p, i) => (
          <Reveal key={p.title} delay={i * 120}>
            <div className="h-full rounded-2xl border border-white/10 bg-white/[0.03] p-6">
              <div className="flex size-10 items-center justify-center rounded-full bg-flame/15 text-flame">
                <i className={`fa-solid ${p.icon}`} aria-hidden></i>
              </div>
              <div className="mt-4 text-lg font-semibold">{p.title}</div>
              <p className="mt-2 text-gray-300">{p.body}</p>
            </div>
          </Reveal>
        ))}
      </div>
    </Section>
  );
}

export default Intro;
