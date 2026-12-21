// The sampler, up close: three samplers on the same recording, each picking
// windows the way the library's does (see src/lib/samplers.ts), one at a
// time, through an epoch.

import { useMemo } from "react";
import {
  FAINT,
  INK,
  MUTE,
  TRIAL_FILL,
  TRIAL_LINE,
  TYPES,
} from "../../lib/colors";
import { mulberry32 } from "../../lib/random";
import {
  randomFixedWindows,
  sequentialFixedWindows,
  trialWindows,
} from "../../lib/samplers";
import {
  makeReachRecording,
  type Interval,
  type ReachRecording,
} from "../../lib/synth";
import CanvasFigure from "../ink/CanvasFigure";
import {
  MONO,
  SANS,
  clamp01,
  dashedWindow,
  ease,
  lane,
  roundRect,
  text,
  ticks,
  type Box,
} from "../ink/canvas";

const DURATION = 60;
const WINDOW = 1.0;
const UNITS = 6;
const EMIT_S = 0.42;
const HOLD_S = 1.6;

type Split = "train" | "valid" | "test";
type Kind = "random" | "sequential" | "trial";

const KINDS: { kind: Kind; cls: string; note: string }[] = [
  {
    kind: "random",
    cls: "RandomFixedWindowSampler",
    note: "random windows, for training",
  },
  {
    kind: "sequential",
    cls: "SequentialFixedWindowSampler",
    note: "windows in order, for evaluation",
  },
  { kind: "trial", cls: "TrialSampler", note: "one window per trial" },
];

/** Split the recording into train / valid / test, cutting between trials. */
function makeSplits(trials: Interval[]): (Interval & { name: Split })[] {
  const plan: [Split, number][] = [
    ["train", 13],
    ["valid", 17],
    ["train", 31],
    ["valid", 35],
    ["train", 47],
    ["test", DURATION],
  ];
  const gaps = trials.slice(1).map((t, i) => (trials[i].end + t.start) / 2);
  let start = 0;
  return plan.map(([name, cut]) => {
    const end =
      cut >= DURATION
        ? DURATION
        : gaps.reduce(
            (best, g) => (Math.abs(g - cut) < Math.abs(best - cut) ? g : best),
            gaps[0],
          );
    const iv = { name, start, end };
    start = end;
    return iv;
  });
}

interface Model {
  rec: ReachRecording;
  splits: (Interval & { name: Split })[];
  eligible: Interval[][];
  epoch: (row: number, e: number) => Interval[];
}

function makeModel(): Model {
  const rec = makeReachRecording(7, DURATION, UNITS, 1, 50);
  const splits = makeSplits(rec.trials);
  const train = splits.filter((s) => s.name === "train");
  const test = splits.filter((s) => s.name === "test");
  const cache = new Map<string, Interval[]>();
  const epoch = (row: number, e: number) => {
    const key = `${row}:${e}`;
    if (!cache.has(key)) {
      const rng = mulberry32(101 + e * 13 + row);
      const kind = KINDS[row].kind;
      cache.set(
        key,
        kind === "random"
          ? randomFixedWindows(train, WINDOW, rng)
          : kind === "sequential"
            ? sequentialFixedWindows(test, WINDOW)
            : trialWindows(rec.trials, rng),
      );
    }
    return cache.get(key)!;
  };
  return { rec, splits, eligible: [train, test, rec.trials], epoch };
}

interface Layout {
  w: number;
  h: number;
  wide: boolean;
  track: { x: number; w: number };
  spikes: Box;
  trials: Box;
  splits: Box;
  axis: number;
  rows: { label: number; band: Box }[];
}

function layout(W: number): Layout {
  const wide = W >= 820;
  if (wide) {
    const x = 262;
    const track = { x, w: W - x - 2 };
    let y = 166;
    const rows = KINDS.map(() => {
      const r = { label: y, band: { x, y, w: track.w, h: 24 } };
      y += 58;
      return r;
    });
    return {
      w: W,
      h: y - 22,
      wide,
      track,
      spikes: { x, y: 2, w: track.w, h: 44 },
      trials: { x, y: 54, w: track.w, h: 24 },
      splits: { x, y: 86, w: track.w, h: 22 },
      axis: 118,
      rows,
    };
  }
  const track = { x: 0, w: W };
  let y = 226;
  const rows = KINDS.map(() => {
    const r = { label: y, band: { x: 0, y: y + 30, w: W, h: 22 } };
    y += 86;
    return r;
  });
  return {
    w: W,
    h: y - 26,
    wide,
    track,
    spikes: { x: 0, y: 22, w: W, h: 40 },
    trials: { x: 0, y: 84, w: W, h: 22 },
    splits: { x: 0, y: 130, w: W, h: 22 },
    axis: 162,
    rows,
  };
}

/** Which epoch a row is in at time t, and how many windows it has emitted. */
function rowState(m: Model, row: number, t: number) {
  let e = 0;
  let local = t + row * 2.3; // the rows do not tick in unison
  for (;;) {
    const n = m.epoch(row, e).length;
    const len = n * EMIT_S + HOLD_S;
    if (local < len) {
      const k = Math.min(n, Math.floor(local / EMIT_S) + 1);
      const since = local - (k - 1) * EMIT_S;
      const fade =
        local > n * EMIT_S + HOLD_S - 0.5
          ? 1 - (local - (n * EMIT_S + HOLD_S - 0.5)) / 0.5
          : 1;
      return { e, n, k, since, fade };
    }
    local -= len;
    e++;
  }
}

function label(
  ctx: CanvasRenderingContext2D,
  L: Layout,
  b: Box,
  name: string,
  type: keyof typeof TYPES,
  typeName: string,
) {
  if (L.wide) {
    text(ctx, name, 0, b.y + b.h / 2 - 1, `700 12.5px ${MONO}`, INK);
    text(
      ctx,
      typeName,
      0,
      b.y + b.h / 2 + 13,
      `400 10.5px ${MONO}`,
      TYPES[type].ink,
    );
  } else {
    const w = text(ctx, name, 0, b.y - 7, `700 12px ${MONO}`, INK);
    text(ctx, typeName, w + 8, b.y - 7, `400 10.5px ${MONO}`, TYPES[type].ink);
  }
}

function SamplerFigure() {
  const m = useMemo(makeModel, []);
  const draw = useMemo(
    () => (ctx: CanvasRenderingContext2D, L: Layout, t: number) => {
      const { rec } = m;
      const sx = L.track.w / DURATION;
      const X = (v: number) => L.track.x + v * sx;

      // The recording: spikes, trials and the splits.
      label(ctx, L, L.spikes, "spikes", "irregular", "IrregularTimeSeries");
      lane(ctx, L.spikes, "irregular");
      ticks(ctx, rec.spikeTimes, rec.spikeUnits, UNITS, 0, DURATION, {
        x: L.spikes.x + 8,
        y: L.spikes.y + 7,
        w: L.spikes.w - 16,
        h: L.spikes.h - 14,
      });
      label(ctx, L, L.trials, "trials", "interval", "Interval");
      lane(ctx, L.trials, "interval");
      for (const iv of rec.trials) {
        roundRect(
          ctx,
          {
            x: X(iv.start),
            y: L.trials.y + 5,
            w: (iv.end - iv.start) * sx,
            h: L.trials.h - 10,
          },
          2,
          TRIAL_FILL,
          TRIAL_LINE,
          1,
        );
      }
      label(ctx, L, L.splits, "splits", "interval", "Interval");
      for (const s of m.splits) {
        const b = {
          x: X(s.start) + 1,
          y: L.splits.y,
          w: (s.end - s.start) * sx - 2,
          h: L.splits.h,
        };
        roundRect(
          ctx,
          b,
          4,
          s.name === "train" ? "#fff" : "#f1f2f4",
          s.name === "train" ? INK : "#aeb3ba",
          1,
        );
        if (b.w > 36)
          text(
            ctx,
            s.name,
            b.x + b.w / 2,
            b.y + b.h / 2 + 4,
            `400 11px ${MONO}`,
            s.name === "train" ? INK : MUTE,
            "center",
          );
      }
      ctx.fillStyle = MUTE;
      ctx.fillRect(L.track.x, L.axis, L.track.w, 1);
      for (let v = 0; v <= DURATION; v += 10) {
        ctx.fillRect(Math.round(X(v)), L.axis, 1, 4);
        text(
          ctx,
          v === DURATION ? "60 s" : `${v}`,
          X(v),
          L.axis + 16,
          `400 10.5px ${MONO}`,
          MUTE,
          v === 0 ? "left" : v === DURATION ? "right" : "center",
        );
      }

      // Three samplers, each picking one window at a time.
      KINDS.forEach(({ cls, note }, row) => {
        const R = L.rows[row];
        const st = rowState(m, row, t);
        const wins = m.epoch(row, st.e);
        const ny = L.wide ? R.label + 27 : R.label + 21;
        text(
          ctx,
          cls,
          0,
          L.wide ? R.label + 9 : R.label + 4,
          `700 ${L.wide ? 13 : 12}px ${MONO}`,
          INK,
        );
        const nw = text(
          ctx,
          note,
          0,
          ny,
          `400 ${L.wide ? 12.5 : 12}px ${SANS}`,
          MUTE,
        );
        text(ctx, `${st.k} / ${st.n}`, nw + 10, ny, `400 11px ${MONO}`, FAINT);
        // where it may pick from: recording bands, airy
        for (const iv of m.eligible[row]) {
          roundRect(
            ctx,
            {
              x: X(iv.start),
              y: R.band.y + 3,
              w: (iv.end - iv.start) * sx,
              h: R.band.h - 6,
            },
            2.5,
            "#fff",
            "rgba(17,19,24,0.32)",
            1,
          );
        }
        // windows picked so far this epoch; the newest is the strongest
        ctx.save();
        ctx.globalAlpha = st.fade;
        for (let j = 0; j < st.k - 1; j++) {
          const w = wins[j];
          ctx.save();
          ctx.globalCompositeOperation = "multiply";
          ctx.globalAlpha = 0.42 * st.fade;
          ctx.fillStyle = "#f8cf55";
          ctx.fillRect(
            X(w.start),
            R.band.y + 3,
            (w.end - w.start) * sx,
            R.band.h - 6,
          );
          ctx.restore();
        }
        ctx.restore();
        const last = wins[st.k - 1];
        if (last && st.fade > 0) {
          const open = ease(clamp01(st.since / 0.22));
          const full = (last.end - last.start) * sx;
          const w = Math.max(2, full * open);
          dashedWindow(
            ctx,
            {
              x: X(last.start) + (full - w) / 2,
              y: R.band.y - 1,
              w,
              h: R.band.h + 2,
            },
            st.fade,
            0.75,
            1.5,
          );
        }
      });
    },
    [m],
  );

  return (
    <CanvasFigure
      layout={layout}
      draw={draw}
      startT={4}
      label="A 60-second recording with spikes, trials and train, valid and test intervals. Three samplers pick windows from it: RandomFixedWindowSampler picks one-second windows from the train intervals in random order, SequentialFixedWindowSampler picks them in order from the test interval, and TrialSampler picks one window per trial."
    />
  );
}

export default SamplerFigure;
