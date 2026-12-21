// Ported from the "Tour" attempt (same project).
//
// Samplers: three samplers as small multiples, on the same recording. Each
// row emits windows the way that sampler does (see src/lib/samplers.ts),
// one `DatasetIndex` at a time, through an epoch.

import { memo, useMemo, useRef, useState } from "react";
import {
  FAINT,
  INK,
  MUTE,
  RULE,
  TRIAL_FILL,
  TRIAL_LINE,
  TYPES,
  WASH,
  WINDOW_TINT,
} from "../lib/colors";
import { PERICH_SESSIONS } from "../lib/content";
import {
  SHORT,
  useElementWidth,
  useInView,
  useInterval,
  useMediaQuery,
  useShouldAnimate,
} from "../lib/hooks";
import { mulberry32 } from "../lib/random";
import {
  randomFixedWindows,
  sequentialFixedWindows,
  trialWindows,
} from "../lib/samplers";
import {
  makeReachRecording,
  type Interval,
  type ReachRecording,
} from "../lib/synth";
import { MONO, SANS, crisp, spikeTicks, type Box } from "./draw";

const DURATION = 60;
const WINDOW = 1.0;
const RECORDING_ID = PERICH_SESSIONS[0];

type Split = "train" | "valid" | "test";
type Kind = "random" | "sequential" | "trial";

const KINDS: { kind: Kind; cls: string; note: string }[] = [
  {
    kind: "random",
    cls: "RandomFixedWindowSampler",
    note: "train intervals, random offset, shuffled",
  },
  {
    kind: "sequential",
    cls: "SequentialFixedWindowSampler",
    note: "test intervals, in order",
  },
  {
    kind: "trial",
    cls: "TrialSampler",
    note: "one window per trial, shuffled",
  },
];

const EMIT_MS = 450; // one DatasetIndex every
const HOLD_MS = 1800; // rest at the end of an epoch
const TICK_MS = 50;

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
  // Move each cut to the middle of the nearest gap between two trials.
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

function windowsFor(
  kind: Kind,
  epoch: number,
  splits: (Interval & { name: Split })[],
  trials: Interval[],
): Interval[] {
  const rng = mulberry32(
    101 + epoch * 13 + KINDS.findIndex((k) => k.kind === kind),
  );
  if (kind === "random")
    return randomFixedWindows(
      splits.filter((s) => s.name === "train"),
      WINDOW,
      rng,
    );
  if (kind === "sequential")
    return sequentialFixedWindows(
      splits.filter((s) => s.name === "test"),
      WINDOW,
    );
  return trialWindows(trials, rng);
}

function eligible(
  kind: Kind,
  splits: (Interval & { name: Split })[],
  trials: Interval[],
) {
  if (kind === "random") return splits.filter((s) => s.name === "train");
  if (kind === "sequential") return splits.filter((s) => s.name === "test");
  return trials;
}

interface RowState {
  epoch: number;
  k: number; // windows emitted so far this epoch
  ms: number; // time since the last emission
}

interface Geometry {
  narrow: boolean;
  width: number;
  track: { x: number; w: number };
  spikes: Box;
  trials: Box;
  splits: Box;
  axis: number;
  rows: { label: number; track: Box; index: number }[];
  height: number;
}

function geometry(W: number, compact = false): Geometry {
  const narrow = W < 720;
  const labelW = narrow ? 0 : 262;
  const track = { x: labelW, w: W - labelW - 2 };
  if (!narrow) {
    const spikes = { x: track.x, y: 2, w: track.w, h: 38 };
    const trials = { x: track.x, y: 48, w: track.w, h: 22 };
    const splits = { x: track.x, y: 78, w: track.w, h: 22 };
    const axis = 108;
    // Short laptop windows: the sampler rows sit closer together.
    let y = compact ? 150 : 162;
    const rows = KINDS.map(() => {
      const r = {
        label: y,
        track: { x: track.x, y, w: track.w, h: compact ? 26 : 30 },
        index: y + (compact ? 44 : 50),
      };
      y += compact ? 70 : 86;
      return r;
    });
    return {
      narrow,
      width: W,
      track,
      spikes,
      trials,
      splits,
      axis,
      rows,
      height: y - 22,
    };
  }
  // Narrow: labels go above their tracks.
  const spikes = { x: 0, y: 20, w: W, h: 34 };
  const trials = { x: 0, y: 76, w: W, h: 18 };
  const splits = { x: 0, y: 116, w: W, h: 20 };
  const axis = 144;
  let y = 196;
  const rows = KINDS.map(() => {
    const r = {
      label: y,
      track: { x: 0, y: y + 30, w: W, h: 26 },
      index: y + 74,
    };
    y += 104;
    return r;
  });
  return {
    narrow,
    width: W,
    track: { x: 0, w: W },
    spikes,
    trials,
    splits,
    axis,
    rows,
    height: y - 18,
  };
}

const RecordingRows = memo(function RecordingRows({
  G,
  rec,
  splits,
}: {
  G: Geometry;
  rec: ReachRecording;
  splits: (Interval & { name: Split })[];
}) {
  const sx = G.track.w / DURATION;
  const X = (t: number) => G.track.x + t * sx;
  const label = (box: Box, name: string, type: string, color: string) =>
    G.narrow ? (
      <text
        x={0}
        y={box.y - 6}
        fontFamily={MONO}
        fontSize={12}
        fontWeight={700}
        fill={INK}
      >
        {name}
        <tspan dx={8} fontSize={10.5} fontWeight={400} fill={color}>
          {type}
        </tspan>
      </text>
    ) : (
      <g>
        <text
          x={0}
          y={box.y + box.h / 2 - (box.h > 30 ? 2 : -4)}
          fontFamily={MONO}
          fontSize={12.5}
          fontWeight={700}
          fill={INK}
        >
          {name}
          {box.h <= 30 && (
            <tspan dx={8} fontSize={10.5} fontWeight={400} fill={color}>
              {type}
            </tspan>
          )}
        </text>
        {box.h > 30 && (
          <text
            x={0}
            y={box.y + box.h / 2 + 12}
            fontFamily={MONO}
            fontSize={10.5}
            fill={color}
          >
            {type}
          </text>
        )}
      </g>
    );

  return (
    <g>
      {label(G.spikes, "spikes", "IrregularTimeSeries", TYPES.irregular.ink)}
      <rect
        x={G.spikes.x + 0.75}
        y={G.spikes.y + 0.75}
        width={G.spikes.w - 1.5}
        height={G.spikes.h - 1.5}
        rx={5}
        fill={TYPES.irregular.fill}
        stroke={INK}
        strokeWidth={1.5}
      />
      <path
        d={spikeTicks(
          rec.spikeTimes,
          rec.spikeUnits,
          0,
          DURATION,
          {
            x: G.track.x + 6,
            y: G.spikes.y + 6,
            w: G.track.w - 12,
            h: G.spikes.h - 12,
          },
          rec.numUnits,
        )}
        stroke="#30343b"
        strokeWidth={1}
        strokeOpacity={0.6}
        shapeRendering="crispEdges"
      />

      {label(G.trials, "trials", "Interval", TYPES.interval.ink)}
      <rect
        x={G.trials.x + 0.75}
        y={G.trials.y + 0.75}
        width={G.trials.w - 1.5}
        height={G.trials.h - 1.5}
        rx={5}
        fill={TYPES.interval.fill}
        stroke={INK}
        strokeWidth={1.5}
      />
      {rec.trials.map((iv, i) => (
        <rect
          key={i}
          x={X(iv.start)}
          y={G.trials.y + 5}
          width={(iv.end - iv.start) * sx}
          height={G.trials.h - 10}
          rx={2}
          fill={TRIAL_FILL}
          stroke={TRIAL_LINE}
          strokeWidth={1}
        />
      ))}

      {label(G.splits, "splits", "Interval", TYPES.interval.ink)}
      {splits.map((s, i) => {
        const x = X(s.start);
        const w = (s.end - s.start) * sx;
        return (
          <g key={i}>
            <rect
              x={x + 0.5}
              y={G.splits.y + 0.5}
              width={w - 1}
              height={G.splits.h - 1}
              fill={s.name === "train" ? "#fff" : WASH}
              stroke={INK}
              strokeWidth={1}
            />
            {w > 34 && (
              <text
                x={x + w / 2}
                y={G.splits.y + G.splits.h / 2 + 4}
                textAnchor="middle"
                fontFamily={MONO}
                fontSize={11}
                fill={s.name === "train" ? INK : MUTE}
              >
                {s.name}
              </text>
            )}
          </g>
        );
      })}

      <g fontFamily={MONO} fontSize={10.5} fill={MUTE} className="tnum">
        <path
          d={`M${G.track.x} ${crisp(G.axis)}H${G.track.x + G.track.w}`}
          stroke={MUTE}
          strokeWidth={1}
        />
        <path
          d={Array.from(
            { length: DURATION / 5 + 1 },
            (_, k) => `M${crisp(X(5 * k))} ${G.axis}v${k % 2 ? 3 : 5}`,
          ).join("")}
          stroke={MUTE}
          strokeWidth={1}
          shapeRendering="crispEdges"
        />
        {Array.from({ length: DURATION / 10 + 1 }, (_, k) => (
          <text
            key={k}
            x={X(10 * k)}
            y={G.axis + 17}
            textAnchor={
              k === 0 ? "start" : k === DURATION / 10 ? "end" : "middle"
            }
          >
            {k === DURATION / 10 ? `${10 * k} s` : 10 * k}
          </text>
        ))}
      </g>
    </g>
  );
});

function SamplersFigure() {
  const [nearRef, near] = useInView<HTMLDivElement>({
    once: true,
    rootMargin: "800px",
  });
  const [viewRef, animate, reduced] = useShouldAnimate<HTMLDivElement>({
    threshold: 0.2,
  });
  const [sizeRef, width] = useElementWidth<HTMLDivElement>();

  const rec = useMemo(
    () => (near ? makeReachRecording(7, DURATION, 8, 1) : null),
    [near],
  );
  const splits = useMemo(() => (rec ? makeSplits(rec.trials) : []), [rec]);

  // Staggered starts, so the three rows do not tick in unison.
  const state = useRef<RowState[]>([
    { epoch: 0, k: 6, ms: 0 },
    { epoch: 0, k: 3, ms: 150 },
    { epoch: 0, k: 5, ms: 300 },
  ]);
  const [, setFrame] = useState(0);

  const windows = useMemo(
    () =>
      rec
        ? KINDS.map(
            ({ kind }) =>
              (epoch: number) =>
                windowsFor(kind, epoch, splits, rec.trials),
          )
        : [],
    [rec, splits],
  );

  useInterval(
    () => {
      if (!rec) return;
      state.current = state.current.map((s, i) => {
        const n = windows[i](s.epoch).length;
        const ms = s.ms + TICK_MS;
        if (s.k >= n) {
          return ms >= HOLD_MS
            ? { epoch: s.epoch + 1, k: 0, ms: 0 }
            : { ...s, ms };
        }
        return ms >= EMIT_MS ? { ...s, k: s.k + 1, ms: 0 } : { ...s, ms };
      });
      setFrame((f) => f + 1);
    },
    animate && rec ? TICK_MS : null,
  );

  const short = useMediaQuery(SHORT);
  const G = useMemo(
    () => (width > 0 ? geometry(width, short) : null),
    [width, short],
  );

  return (
    <div ref={nearRef}>
      <div ref={viewRef}>
        <div ref={sizeRef} className="w-full">
          {G && rec && (
            <svg
              width={G.width}
              height={G.height}
              viewBox={`0 0 ${G.width} ${G.height}`}
              className="block"
              role="img"
              aria-label="A 60-second recording with spikes, trials and train, valid and test intervals. Below it, three rows show the windows emitted by RandomFixedWindowSampler (1-second windows tiling the train intervals in shuffled order), SequentialFixedWindowSampler (1-second windows tiling the test interval in order) and TrialSampler (one window per trial, shuffled)."
            >
              <RecordingRows G={G} rec={rec} splits={splits} />
              {KINDS.map(({ kind, cls, note }, i) => {
                const row = G.rows[i];
                const tr = row.track;
                const sx = tr.w / DURATION;
                const all = windows[i](reduced ? 0 : state.current[i].epoch);
                const s = state.current[i];
                // Without motion: a frozen moment, part way through an epoch.
                const k = reduced
                  ? Math.ceil(all.length * 0.4)
                  : Math.min(s.k, all.length);
                const shown = all.slice(0, k);
                const last =
                  k > 0 && (reduced || s.k <= all.length) ? shown[k - 1] : null;
                const fade =
                  !reduced && s.k >= all.length
                    ? Math.max(0, 1 - Math.max(0, s.ms - HOLD_MS + 500) / 500)
                    : 1;
                const idx = last ?? all[all.length - 1];
                return (
                  <g key={kind}>
                    {i === 0 && (
                      <path
                        d={`M0 ${crisp(G.rows[0].label - 24)}H${G.width}`}
                        stroke={RULE}
                        strokeWidth={1}
                      />
                    )}
                    {/* label */}
                    <text
                      x={0}
                      y={G.narrow ? row.label + 4 : row.label + 12}
                      fontFamily={MONO}
                      fontSize={13}
                      fontWeight={700}
                      fill={INK}
                    >
                      {cls}
                    </text>
                    <text
                      x={0}
                      y={G.narrow ? row.label + 21 : row.label + 30}
                      fontFamily={SANS}
                      fontSize={12.5}
                      fill={MUTE}
                    >
                      {note}
                    </text>
                    {!G.narrow && (
                      <text
                        x={0}
                        y={row.label + 47}
                        fontFamily={MONO}
                        fontSize={11}
                        fill={FAINT}
                        className="tnum"
                      >
                        {`epoch ${reduced ? 1 : s.epoch + 1} · ${k} of ${all.length}`}
                      </text>
                    )}

                    {/* track: where this sampler may place windows */}
                    <path
                      d={`M${tr.x} ${crisp(tr.y + tr.h / 2)}H${tr.x + tr.w}`}
                      stroke={RULE}
                      strokeWidth={1}
                    />
                    {eligible(kind, splits, rec.trials).map((iv, j) => (
                      <rect
                        key={j}
                        x={tr.x + iv.start * sx}
                        y={tr.y + 3}
                        width={(iv.end - iv.start) * sx}
                        height={tr.h - 6}
                        fill={WASH}
                        stroke="#d5d9de"
                        strokeWidth={1}
                      />
                    ))}

                    {/* windows emitted so far this epoch */}
                    <g style={{ opacity: fade }}>
                      {shown.map((w, j) => (
                        <rect
                          key={`${s.epoch}-${j}`}
                          className={reduced ? undefined : "grow-y"}
                          x={tr.x + w.start * sx}
                          y={tr.y + 1}
                          width={(w.end - w.start) * sx}
                          height={tr.h - 2}
                          fill={WINDOW_TINT}
                          fillOpacity={w === last ? 0.75 : 0.38}
                          stroke={w === last ? INK : "none"}
                          strokeWidth={1.25}
                          strokeDasharray="3 2"
                          style={{ mixBlendMode: "multiply" }}
                        />
                      ))}
                    </g>

                    {/* the index it just emitted */}
                    {idx && (
                      <text
                        x={tr.x}
                        y={row.index - (G.narrow ? 0 : 6)}
                        fontFamily={MONO}
                        fontSize={G.narrow ? 10.5 : 11.5}
                        fill={MUTE}
                        className="tnum"
                        style={{ whiteSpace: "pre" }}
                      >
                        <tspan fill={INK}>DatasetIndex</tspan>(
                        {G.narrow ? "recording_id" : `"${RECORDING_ID}"`},{" "}
                        {idx.start.toFixed(2).padStart(5)},{" "}
                        {idx.end.toFixed(2).padStart(5)})
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          )}
        </div>
      </div>
    </div>
  );
}

export default SamplersFigure;
