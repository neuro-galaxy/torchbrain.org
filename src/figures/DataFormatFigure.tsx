// The paper's data format figure, alive: a recording as a `Data` object, a dashed
// window that glides along it, and the sliced view that `data.slice(t_start,
// t_end)` returns, recomputed from the same synthetic data on every frame.

import { memo, useMemo, useRef, useState } from "react";
import {
  BOX,
  INK,
  MUTE,
  TRACE,
  TRACE_2,
  TRIAL_FILL,
  TRIAL_LINE,
  TYPES,
  WINDOW_TINT,
  WINDOW_TINT_ALPHA,
  type TypeKey,
} from "../lib/colors";
import {
  useAnimationFrame,
  useElementWidth,
  useShortViewport,
  useShouldAnimate,
} from "../lib/hooks";
import { mulberry32, uniform, valueNoise } from "../lib/random";
import { makeReachRecording, type ReachRecording } from "../lib/synth";
import {
  MONO,
  SANS,
  clamp,
  crisp,
  ease,
  lerp,
  overlapping,
  spikeTicks,
  tracePath,
  type Box,
} from "./draw";

const DURATION = 12; // seconds of recording drawn on the left
const COUNT_COL = 96; // the sliced view's column of per-field counts
const NUM_UNITS = 5;
const LFP_RATE = 1000;

type LaneKey = "spikes" | "lfp" | "cursor" | "trials";

const LANES: {
  key: LaneKey;
  type: TypeKey;
  typeName: string;
  rate?: string;
}[] = [
  { key: "spikes", type: "irregular", typeName: "IrregularTimeSeries" },
  { key: "lfp", type: "regular", typeName: "RegularTimeSeries", rate: "1 kHz" },
  {
    key: "cursor",
    type: "regular",
    typeName: "RegularTimeSeries",
    rate: "100 Hz",
  },
  { key: "trials", type: "interval", typeName: "Interval" },
];

const UNITS_ROWS = [
  ["u0", "M1", "SU"],
  ["u1", "PMd", "MU"],
];

/* -------------------------------------------------------------------------- */
/* Layout                                                                     */
/* -------------------------------------------------------------------------- */

interface Lane {
  lane: Box;
  data: Box;
}

interface Layout {
  wide: boolean;
  width: number;
  height: number;
  pad: number;
  left: Box;
  right: Box;
  lanesL: Lane[];
  lanesR: Lane[];
  axisL: number; // y of the time axis
  axisR: number;
  unitsL: Lane;
  unitsR: Lane;
  mid: Box;
}

function computeLayout(W: number, compact = false): Layout {
  const wide = W >= 860;
  if (wide) {
    const pad = 14;
    // The middle keeps the room its labels need; the boxes share the rest.
    const midW = Math.max(150, Math.round(W * 0.14));
    const leftW = Math.round((W - midW) * 0.64);
    const rightW = W - midW - leftW;
    const labelCol = 152;
    // On short laptop screens the lanes are a little shorter (labels keep
    // their size), so the whole figure fits in the first screen.
    const heights = compact ? [46, 42, 40, 36] : [52, 46, 44, 38];
    const gap = 8;
    const lanesL: Lane[] = [];
    const lanesR: Lane[] = [];
    let y = compact ? 46 : 48;
    for (const h of heights) {
      const lane = { x: pad, y, w: leftW - 2 * pad, h };
      lanesL.push({
        lane,
        data: {
          x: pad + labelCol,
          y: y + 8,
          w: lane.w - labelCol - 16,
          h: h - 16,
        },
      });
      const laneR = { x: W - rightW + pad, y, w: rightW - 2 * pad, h };
      lanesR.push({
        lane: laneR,
        data: {
          x: laneR.x + COUNT_COL,
          y: y + 8,
          w: laneR.w - COUNT_COL - 14,
          h: h - 16,
        },
      });
      y += h + gap;
    }
    const axis = y + 8;
    const uy = axis + 42;
    const uh = compact ? 66 : 70;
    const unitsLane = { x: pad, y: uy, w: leftW - 2 * pad, h: uh };
    const unitsLaneR = {
      x: W - rightW + pad,
      y: uy,
      w: rightW - 2 * pad,
      h: uh,
    };
    const height = uy + uh + pad + 2;
    return {
      wide,
      width: W,
      height,
      pad,
      left: { x: 1, y: 1, w: leftW - 2, h: height - 2 },
      right: { x: W - rightW + 1, y: 1, w: rightW - 2, h: height - 2 },
      lanesL,
      lanesR,
      axisL: axis,
      axisR: axis,
      unitsL: {
        lane: unitsLane,
        data: {
          x: pad + labelCol,
          y: uy + 9,
          w: unitsLane.w - labelCol - 16,
          h: uh - 18,
        },
      },
      unitsR: {
        lane: unitsLaneR,
        data: {
          x: unitsLaneR.x + COUNT_COL,
          y: uy + 9,
          w: unitsLaneR.w - COUNT_COL - 14,
          h: uh - 18,
        },
      },
      mid: { x: leftW, y: 0, w: W - leftW - rightW, h: height },
    };
  }

  // Narrow: the sliced view moves under the recording.
  const pad = 10;
  const lanesL: Lane[] = [];
  const lanesR: Lane[] = [];
  // Labels sit on their own line above each lane, clear of the window.
  let y = 44;
  for (const h of [46, 40, 38, 32]) {
    const lane = { x: pad, y: y + 18, w: W - 2 * pad, h };
    lanesL.push({
      lane,
      data: { x: pad + 10, y: lane.y + 6, w: lane.w - 20, h: h - 12 },
    });
    y += 18 + h + 6;
  }
  const axisL = y + 8;
  const uyL = axisL + 42;
  const uh = 72;
  const leftH = uyL + uh + pad + 2;
  const mid = { x: 0, y: leftH, w: W, h: 64 };
  const top = mid.y + mid.h;
  y = top + 44;
  for (const h of [46, 40, 38, 32]) {
    const lane = { x: pad, y: y + 18, w: W - 2 * pad, h };
    lanesR.push({
      lane,
      data: { x: pad + 10, y: lane.y + 6, w: lane.w - 20, h: h - 12 },
    });
    y += 18 + h + 6;
  }
  const axisR = y + 8;
  const uyR = axisR + 42;
  const height = uyR + uh + pad + 2;
  const unitsData = (uy: number) => ({
    x: pad + 96,
    y: uy + 10,
    w: W - 2 * pad - 106,
    h: uh - 20,
  });
  return {
    wide,
    width: W,
    height,
    pad,
    left: { x: 1, y: 1, w: W - 2, h: leftH - 2 },
    right: { x: 1, y: top + 1, w: W - 2, h: height - top - 2 },
    lanesL,
    lanesR,
    axisL,
    axisR,
    unitsL: {
      lane: { x: pad, y: uyL, w: W - 2 * pad, h: uh },
      data: unitsData(uyL),
    },
    unitsR: {
      lane: { x: pad, y: uyR, w: W - 2 * pad, h: uh },
      data: { x: pad + 14, y: uyR + 10, w: W - 2 * pad - 28, h: uh - 20 },
    },
    mid,
  };
}

/* -------------------------------------------------------------------------- */
/* The window's path: glide, rest, glide                                      */
/* -------------------------------------------------------------------------- */

interface Win {
  s: number;
  len: number;
}

const DWELL = 2.6; // seconds resting on a window
const GLIDE = 2.4; // seconds gliding to the next

function makeTargets(rec: ReachRecording): Win[] {
  const rng = mulberry32(23);
  const fwd: Win[] = [];
  const back: Win[] = [];
  let s = 0.3;
  for (;;) {
    const len = Math.round(uniform(rng, 1.0, 2.0) * 4) / 4;
    if (s + len > DURATION - 0.25) break;
    fwd.push({ s, len });
    s += uniform(rng, 1.3, 2.1);
  }
  s = DURATION - 0.3;
  for (;;) {
    const len = Math.round(uniform(rng, 1.0, 2.0) * 4) / 4;
    s -= len;
    if (s < 0.9) break;
    back.push({ s, len });
    s -= uniform(rng, 0.5, 1.2);
  }
  const cycle = [...fwd, ...back.slice(1)];

  // Start on a window that frames one whole trial, as in the paper.
  const trial = rec.trials[Math.min(3, rec.trials.length - 1)];
  const nice = { s: trial.start - 0.3, len: trial.end - trial.start + 0.6 };
  let best = 0;
  for (let i = 0; i < fwd.length; i++) {
    if (Math.abs(cycle[i].s - nice.s) < Math.abs(cycle[best].s - nice.s))
      best = i;
  }
  cycle[best] = nice;
  return [...cycle.slice(best), ...cycle.slice(0, best)];
}

function windowAt(targets: Win[], tau: number): Win {
  const period = DWELL + GLIDE;
  const total = targets.length * period;
  const t = ((tau % total) + total) % total;
  const k = Math.floor(t / period);
  const u = t - k * period;
  const a = targets[k];
  if (u < DWELL) return a;
  const b = targets[(k + 1) % targets.length];
  const e = ease((u - DWELL) / GLIDE);
  return { s: lerp(a.s, b.s, e), len: lerp(a.len, b.len, e) };
}

/* -------------------------------------------------------------------------- */
/* Drawing                                                                    */
/* -------------------------------------------------------------------------- */

function laneContent(
  key: LaneKey,
  rec: ReachRecording,
  t0: number,
  t1: number,
  data: Box,
  open = false,
) {
  if (key === "spikes") {
    return (
      <path
        d={spikeTicks(rec.spikeTimes, rec.spikeUnits, t0, t1, data, NUM_UNITS)}
        stroke={INK}
        strokeWidth={1}
        shapeRendering="crispEdges"
      />
    );
  }
  if (key === "lfp") {
    const amp = data.h / 4.4;
    return (
      <g fill="none" strokeLinejoin="round" strokeWidth={1.1}>
        {[0, 1].map((ch) => (
          <path
            key={ch}
            stroke={ch ? TRACE_2 : TRACE}
            d={tracePath(
              rec.lfp[ch],
              rec.lfpRate,
              t0,
              t1,
              data.x,
              data.w,
              data.y + data.h * (ch ? 0.73 : 0.27),
              amp,
            )}
          />
        ))}
      </g>
    );
  }
  if (key === "cursor") {
    const amp = data.h * 0.46;
    const mid = data.y + data.h / 2;
    return (
      <g fill="none" strokeWidth={1.4} strokeLinejoin="round">
        <path
          d={tracePath(
            rec.handVel[1],
            rec.handRate,
            t0,
            t1,
            data.x,
            data.w,
            mid,
            amp,
          )}
          stroke={TRACE_2}
        />
        <path
          d={tracePath(
            rec.handVel[0],
            rec.handRate,
            t0,
            t1,
            data.x,
            data.w,
            mid,
            amp,
          )}
          stroke={TRACE}
        />
      </g>
    );
  }
  // trials: whole intervals that overlap the window (Interval.slice does not
  // clip them), cut at the edge of the plot with an open end.
  const sx = data.w / (t1 - t0);
  const y = data.y + 2;
  const h = data.h - 4;
  return overlapping(rec.trials, t0, t1).map((iv, i) => {
    const xa = data.x + (Math.max(iv.start, t0) - t0) * sx;
    const xb = data.x + (Math.min(iv.end, t1) - t0) * sx;
    const cutL = open && iv.start < t0;
    const cutR = open && iv.end > t1;
    if (!cutL && !cutR) {
      return (
        <rect
          key={i}
          x={xa}
          y={y}
          width={Math.max(0, xb - xa)}
          height={h}
          rx={3}
          fill={TRIAL_FILL}
          stroke={TRIAL_LINE}
          strokeWidth={1.2}
        />
      );
    }
    const r = 3;
    const d = [
      cutL ? `M${xa} ${y}` : `M${xa + r} ${y}`,
      cutR
        ? `L${xb} ${y}`
        : `L${xb - r} ${y}Q${xb} ${y} ${xb} ${y + r}L${xb} ${y + h - r}Q${xb} ${y + h} ${xb - r} ${y + h}`,
      cutR ? `M${xb} ${y + h}` : "",
      cutL
        ? `L${xa} ${y + h}`
        : `L${xa + r} ${y + h}Q${xa} ${y + h} ${xa} ${y + h - r}L${xa} ${y + r}Q${xa} ${y} ${xa + r} ${y}`,
    ].join("");
    return (
      <g key={i}>
        <rect
          x={xa}
          y={y}
          width={Math.max(0, xb - xa)}
          height={h}
          fill={TRIAL_FILL}
        />
        <path d={d} fill="none" stroke={TRIAL_LINE} strokeWidth={1.2} />
      </g>
    );
  });
}

function LaneFrame({ lane, type }: { lane: Box; type: TypeKey }) {
  return (
    <rect
      x={lane.x + 0.75}
      y={lane.y + 0.75}
      width={lane.w - 1.5}
      height={lane.h - 1.5}
      rx={6}
      fill={TYPES[type].fill}
      stroke={INK}
      strokeWidth={1.5}
    />
  );
}

function LaneLabel({
  lane,
  spec,
  wide,
}: {
  lane: Box;
  spec: (typeof LANES)[number];
  wide: boolean;
}) {
  const color = TYPES[spec.type].ink;
  if (wide) {
    const cy = lane.y + lane.h / 2;
    return (
      <g>
        <text
          x={lane.x + 14}
          y={cy - 1}
          fontFamily={MONO}
          fontSize={15}
          fontWeight={700}
          fill={INK}
        >
          {spec.key}
          {spec.rate && (
            <tspan fontSize={11} fontWeight={400} fill={MUTE} dx={8}>
              {spec.rate}
            </tspan>
          )}
        </text>
        <text
          x={lane.x + 14}
          y={cy + 14}
          fontFamily={MONO}
          fontSize={11}
          fill={color}
        >
          {spec.typeName}
        </text>
      </g>
    );
  }
  // Narrow: the label sits on its own line above the lane.
  return (
    <text
      x={lane.x + 2}
      y={lane.y - 6}
      fontFamily={MONO}
      fontSize={12.5}
      fontWeight={700}
      fill={INK}
    >
      {spec.key}
      <tspan dx={8} fontSize={10.5} fontWeight={400} fill={color}>
        {spec.typeName}
      </tspan>
      {spec.rate && (
        <tspan dx={6} fontSize={10.5} fontWeight={400} fill={MUTE}>
          {spec.rate}
        </tspan>
      )}
    </text>
  );
}

function UnitsTable({
  units,
  labels,
  wide,
}: {
  units: Lane;
  labels: boolean;
  wide: boolean;
}) {
  const { lane, data } = units;
  const cols = [0, 0.36, 0.68].map((f) => data.x + f * data.w);
  const fs = wide ? 11.5 : 11;
  return (
    <g>
      <LaneFrame lane={lane} type="arraydict" />
      {labels && (
        <g>
          <text
            x={lane.x + (wide ? 14 : 10)}
            y={lane.y + 23}
            fontFamily={MONO}
            fontSize={wide ? 15 : 12.5}
            fontWeight={700}
            fill={INK}
          >
            units
          </text>
          <text
            x={lane.x + (wide ? 14 : 10)}
            y={lane.y + 39}
            fontFamily={MONO}
            fontSize={11}
            fill={TYPES.arraydict.ink}
          >
            ArrayDict
          </text>
          <text
            x={lane.x + (wide ? 14 : 10)}
            y={lane.y + 55}
            fontFamily={SANS}
            fontSize={11}
            fill={MUTE}
          >
            (no time axis)
          </text>
        </g>
      )}
      <g fontFamily={MONO} fontSize={fs} fill={INK}>
        {["id", "region", "type"].map((h, i) => (
          <text key={h} x={cols[i]} y={data.y + 12} fontWeight={700}>
            {h}
          </text>
        ))}
        <path
          d={`M${data.x} ${crisp(data.y + 18)}H${data.x + data.w}`}
          stroke={TYPES.arraydict.ink}
          strokeOpacity={0.5}
          strokeWidth={1}
        />
        {UNITS_ROWS.map((row, r) =>
          row.map((v, i) => (
            <text key={`${r}-${i}`} x={cols[i]} y={data.y + 31 + r * 14}>
              {v}
            </text>
          )),
        )}
        <text x={cols[0] + 2} y={data.y + 56} fill={MUTE} fontSize={10}>
          ⋮
        </text>
      </g>
    </g>
  );
}

function Arrowhead({
  x,
  y,
  dir,
}: {
  x: number;
  y: number;
  dir: "right" | "down";
}) {
  const d = dir === "right" ? `M${x} ${y}l-9 -4.5v9z` : `M${x} ${y}l-4.5 -9h9z`;
  return <path d={d} fill={INK} />;
}

/** The recording side, which does not change while the window moves. */
const RecordingSide = memo(function RecordingSide({
  L,
  rec,
}: {
  L: Layout;
  rec: ReachRecording;
}) {
  const data0 = L.lanesL[0].data;
  const sx = data0.w / DURATION;
  const ax = L.axisL;
  return (
    <g>
      <rect
        x={L.left.x}
        y={L.left.y}
        width={L.left.w}
        height={L.left.h}
        rx={14}
        fill={BOX}
        stroke={INK}
        strokeWidth={2}
      />
      <text
        x={L.pad + (L.wide ? 6 : 4)}
        y={L.wide ? 36 : 31}
        fontFamily={MONO}
        fontSize={L.wide ? 26 : 21}
        fontWeight={700}
        fill={INK}
      >
        Data
        <tspan
          dx={14}
          fontFamily={SANS}
          fontSize={L.wide ? 14 : 12.5}
          fontWeight={400}
          fill={MUTE}
        >
          one recording
        </tspan>
      </text>
      {LANES.map((spec, i) => {
        const { lane, data } = L.lanesL[i];
        return (
          <g key={spec.key}>
            <LaneFrame lane={lane} type={spec.type} />
            <LaneLabel lane={lane} spec={spec} wide={L.wide} />
            {laneContent(spec.key, rec, 0, DURATION, data)}
          </g>
        );
      })}

      {/* time axis */}
      <g fontFamily={MONO} fontSize={10.5} fill={MUTE} className="tnum">
        {L.wide && (
          <text x={L.pad + 14} y={ax + 4} fontFamily={SANS} fontSize={13}>
            time
          </text>
        )}
        <path
          d={`M${data0.x} ${crisp(ax)}H${data0.x + data0.w + 10}`}
          stroke={INK}
          strokeWidth={1.2}
        />
        <Arrowhead x={data0.x + data0.w + 16} y={crisp(ax)} dir="right" />
        <path
          d={Array.from(
            { length: DURATION + 1 },
            (_, s) => `M${crisp(data0.x + s * sx)} ${ax}v4`,
          ).join("")}
          stroke={INK}
          strokeWidth={1}
          shapeRendering="crispEdges"
        />
        {Array.from({ length: DURATION / 2 + 1 }, (_, k) => (
          <text
            key={k}
            x={data0.x + 2 * k * sx}
            y={ax + 16}
            textAnchor="middle"
          >
            {k === DURATION / 2 ? "12 s" : 2 * k}
          </text>
        ))}
      </g>

      <UnitsTable units={L.unitsL} labels wide={L.wide} />
    </g>
  );
});

/** The middle: one call, with the window's real bounds. */
function Middle({ L, win }: { L: Layout; win: Win }) {
  const call = `data.slice(${win.s.toFixed(1)}, ${(win.s + win.len).toFixed(1)})`;
  if (L.wide) {
    const cx = L.mid.x + L.mid.w / 2;
    const ay = L.lanesL[1].lane.y + L.lanesL[1].lane.h + 4;
    const x0 = L.mid.x + 12;
    const x1 = L.mid.x + L.mid.w - 12;
    const uy = L.unitsL.lane.y + L.unitsL.lane.h / 2;
    return (
      <g>
        <text
          x={cx}
          y={ay - 12}
          textAnchor="middle"
          fontFamily={MONO}
          fontSize={L.mid.w < 170 ? 11.5 : 12.5}
          fontWeight={700}
          fill={INK}
          className="tnum"
        >
          {call}
        </text>
        <path
          d={`M${x0} ${crisp(ay)}H${x1 - 8}`}
          stroke={INK}
          strokeWidth={2}
        />
        <Arrowhead x={x1} y={crisp(ay)} dir="right" />
        <path
          d={`M${x0} ${crisp(uy)}H${x1 - 8}`}
          stroke={MUTE}
          strokeWidth={1.5}
          strokeDasharray="5 4"
        />
        <path d={`M${x1} ${crisp(uy)}l-9 -4.5v9z`} fill={MUTE} />
      </g>
    );
  }
  const { y, h } = L.mid;
  const ax = 30;
  return (
    <g>
      <path
        d={`M${crisp(ax)} ${y + 8}V${y + h - 16}`}
        stroke={INK}
        strokeWidth={2}
      />
      <Arrowhead x={crisp(ax)} y={y + h - 7} dir="down" />
      <text
        x={ax + 20}
        y={y + h / 2 + 4}
        fontFamily={MONO}
        fontSize={13}
        fontWeight={700}
        fill={INK}
        className="tnum"
      >
        {call}
      </text>
    </g>
  );
}

/** How much of each field the window holds, as `slice` returns it. */
function counts(rec: ReachRecording, t0: number, t1: number): string[][] {
  let spikes = 0;
  for (let i = 0; i < rec.spikeTimes.length; i++) {
    const t = rec.spikeTimes[i];
    if (t >= t0 && t < t1) spikes++;
  }
  const samples = (rate: number) =>
    Math.ceil(t1 * rate - 1e-9) - Math.ceil(t0 * rate - 1e-9);
  const trials = overlapping(rec.trials, t0, t1).length;
  const n = (x: number) => x.toLocaleString("en-US");
  return [
    [n(spikes), "spikes"],
    [n(samples(rec.lfpRate)), "samples"],
    [n(samples(rec.handRate)), "samples"],
    [String(trials), trials === 1 ? "trial" : "trials"],
  ];
}

/** The sliced view: recomputed from the recording for the current window. */
function SlicedSide({
  L,
  rec,
  win,
}: {
  L: Layout;
  rec: ReachRecording;
  win: Win;
}) {
  const t0 = win.s;
  const t1 = win.s + win.len;
  const len = win.len;
  const data0 = L.lanesR[0].data;
  const ax = L.axisR;
  const sx = data0.w / len;
  const ticks = Math.floor(len / 0.5 + 1e-6);
  const n = counts(rec, t0, t1);
  return (
    <g>
      <rect
        x={L.right.x}
        y={L.right.y}
        width={L.right.w}
        height={L.right.h}
        rx={14}
        fill={BOX}
        stroke={INK}
        strokeWidth={2}
      />
      <text
        x={L.right.x + L.pad + (L.wide ? 5 : 3)}
        y={L.right.y + (L.wide ? 35 : 30)}
        fontFamily={MONO}
        fontSize={L.wide ? 26 : 21}
        fontWeight={700}
        fill={INK}
      >
        Data
        <tspan
          dx={14}
          fontFamily={SANS}
          fontSize={L.wide ? 14 : 12.5}
          fontWeight={400}
          fill={MUTE}
        >
          the window
        </tspan>
      </text>
      {LANES.map((spec, i) => {
        const { lane, data } = L.lanesR[i];
        const [num, unit] = n[i];
        return (
          <g key={spec.key}>
            <LaneFrame lane={lane} type={spec.type} />
            {L.wide ? (
              <g fontFamily={MONO} className="tnum">
                <text
                  x={lane.x + 14}
                  y={lane.y + lane.h / 2 - 1}
                  fontSize={15}
                  fontWeight={700}
                  fill={INK}
                >
                  {num}
                </text>
                <text
                  x={lane.x + 14}
                  y={lane.y + lane.h / 2 + 14}
                  fontSize={11}
                  fill={TYPES[spec.type].ink}
                >
                  {unit}
                </text>
              </g>
            ) : (
              <text
                x={lane.x + 2}
                y={lane.y - 6}
                fontFamily={MONO}
                fontSize={12.5}
                fontWeight={700}
                fill={INK}
                className="tnum"
              >
                {spec.key}
                <tspan dx={8} fontWeight={400} fill={TYPES[spec.type].ink}>
                  {num} {unit}
                </tspan>
              </text>
            )}
            <clipPath id={`f1-clip-${i}`}>
              <rect x={data.x} y={lane.y} width={data.w} height={lane.h} />
            </clipPath>
            <g clipPath={`url(#f1-clip-${i})`}>
              {laneContent(spec.key, rec, t0, t1, data, true)}
            </g>
          </g>
        );
      })}
      <g fontFamily={MONO} fontSize={10.5} fill={MUTE} className="tnum">
        <path
          d={`M${data0.x} ${crisp(ax)}H${data0.x + data0.w + 8}`}
          stroke={INK}
          strokeWidth={1.2}
        />
        <Arrowhead x={data0.x + data0.w + 14} y={crisp(ax)} dir="right" />
        <path
          d={
            Array.from(
              { length: ticks + 1 },
              (_, k) => `M${crisp(data0.x + k * 0.5 * sx)} ${ax}v4`,
            ).join("") + `M${crisp(data0.x)} ${ax - 5}v9`
          }
          stroke={INK}
          strokeWidth={1}
          shapeRendering="crispEdges"
        />
        <text x={data0.x} y={ax + 16} textAnchor="middle">
          0
        </text>
        <text x={data0.x + data0.w} y={ax + 16} textAnchor="end">
          {len.toFixed(1)} s
        </text>
      </g>
      <UnitsTable units={L.unitsR} labels={L.wide} wide={L.wide} />
    </g>
  );
}

/** The dashed window over the recording, with its edge labels. */
function WindowOverlay({ L, win }: { L: Layout; win: Win }) {
  const data0 = L.lanesL[0].data;
  const sx = data0.w / DURATION;
  const x0 = data0.x + win.s * sx;
  const x1 = data0.x + (win.s + win.len) * sx;
  const top = L.lanesL[0].lane.y - 7;
  const bottom = L.axisL + 4;
  const lx0 = Math.min(x0, (x0 + x1) / 2 - 27);
  const lx1 = Math.max(x1, (x0 + x1) / 2 + 20);
  const labels = (
    <g fontFamily={MONO} fontSize={11.5} fill={INK}>
      <text x={lx0} y={L.axisL + 32} textAnchor="middle">
        t_start
      </text>
      <text x={lx1} y={L.axisL + 32} textAnchor="middle">
        t_end
      </text>
    </g>
  );
  if (!L.wide) {
    // On phones, the window is drawn over each lane, leaving the label lines
    // between lanes clear.
    const spans = L.lanesL.map(({ lane }, i) => [
      lane.y - 3,
      i === L.lanesL.length - 1 ? L.axisL + 4 : lane.y + lane.h + 3,
    ]);
    return (
      <g>
        {spans.map(([a, b], i) => (
          <g key={i}>
            <rect
              x={x0}
              y={a}
              width={x1 - x0}
              height={b - a}
              fill={WINDOW_TINT}
              fillOpacity={WINDOW_TINT_ALPHA}
              style={{ mixBlendMode: "multiply" }}
            />
            <rect
              x={x0}
              y={a}
              width={x1 - x0}
              height={b - a}
              fill="none"
              stroke={INK}
              strokeWidth={1.5}
              strokeDasharray="4 3"
            />
          </g>
        ))}
        {labels}
      </g>
    );
  }
  return (
    <g>
      <rect
        x={x0}
        y={top}
        width={x1 - x0}
        height={bottom - top}
        fill={WINDOW_TINT}
        fillOpacity={WINDOW_TINT_ALPHA}
        style={{ mixBlendMode: "multiply" }}
      />
      <rect
        x={x0}
        y={top}
        width={x1 - x0}
        height={bottom - top}
        fill="none"
        stroke={INK}
        strokeWidth={1.5}
        strokeDasharray="5 4"
        pointerEvents="all"
        style={{ cursor: "grab" }}
      />
      <g fontFamily={MONO} fontSize={11.5} fill={INK}>
        <text x={lx0} y={L.axisL + 32} textAnchor="middle">
          t_start
        </text>
        <text x={lx1} y={L.axisL + 32} textAnchor="middle">
          t_end
        </text>
      </g>
    </g>
  );
}

/**
 * A synthetic LFP channel dominated by slow (1 to 4 Hz) waves, with a small
 * beta ripple. Sampled at 1 kHz like the paper's listing, but slow enough to
 * read as a trace over the whole 12 s recording, as in the paper's figure.
 */
function slowLfp(seed: number, rate: number): Float32Array {
  const rng = mulberry32(seed);
  const n = Math.round(DURATION * rate);
  const x = new Float32Array(n);
  const f1 = uniform(rng, 1.4, 1.9);
  const f2 = uniform(rng, 2.8, 3.6);
  const p1 = rng() * 2 * Math.PI;
  const p2 = rng() * 2 * Math.PI;
  let max = 1e-6;
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    x[i] =
      0.55 *
        Math.sin(2 * Math.PI * f1 * t + p1) *
        (0.75 + 0.25 * valueNoise(t * 0.7, seed)) +
      0.3 * Math.sin(2 * Math.PI * f2 * t + p2) +
      0.25 * valueNoise(t * 4, seed + 1) +
      0.07 *
        Math.sin(2 * Math.PI * 18 * t) *
        (0.5 + 0.5 * valueNoise(t, seed + 2)) +
      0.02 * valueNoise(t * 60, seed + 3);
    max = Math.max(max, Math.abs(x[i]));
  }
  for (let i = 0; i < n; i++) x[i] /= max;
  return x;
}

/* -------------------------------------------------------------------------- */

function DataFormatFigure() {
  const [sizeRef, width] = useElementWidth<HTMLDivElement>();
  const [viewRef, animate] = useShouldAnimate<HTMLDivElement>({
    threshold: 0.05,
  });
  const rec = useMemo(() => {
    const r = makeReachRecording(4, DURATION, NUM_UNITS, 2, LFP_RATE);
    return { ...r, lfp: [slowLfp(41, LFP_RATE), slowLfp(42, LFP_RATE)] };
  }, []);
  const targets = useMemo(() => makeTargets(rec), [rec]);
  const tau = useRef(0);
  const [win, setWin] = useState<Win>(() => targets[0]);

  // Optional: the window can be dragged. It rests where it is let go, then
  // glides back into its own path.
  const drag = useRef<{ offset: number } | null>(null);
  const manual = useRef<{ win: Win; at: number } | null>(null);
  const blend = useRef<{ from: Win; at: number } | null>(null);

  useAnimationFrame((dt) => {
    const now = performance.now();
    if (drag.current) return;
    if (manual.current) {
      if (now - manual.current.at < 2500) return;
      blend.current = { from: manual.current.win, at: now };
      manual.current = null;
    }
    tau.current += dt;
    let next = windowAt(targets, tau.current);
    if (blend.current) {
      const u = (now - blend.current.at) / 1600;
      if (u >= 1) blend.current = null;
      else {
        const e = ease(u);
        next = {
          s: lerp(blend.current.from.s, next.s, e),
          len: lerp(blend.current.from.len, next.len, e),
        };
      }
    }
    setWin({ s: clamp(next.s, 0, DURATION - next.len), len: next.len });
  }, animate);

  const compact = useShortViewport();
  const L = useMemo(
    () => (width > 0 ? computeLayout(width, compact) : null),
    [width, compact],
  );

  /** Recording time under the pointer, or null outside the recording. */
  const timeAt = (e: React.PointerEvent<SVGSVGElement>): number | null => {
    if (!L) return null;
    const box = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - box.left;
    const y = e.clientY - box.top;
    const d0 = L.lanesL[0].data;
    const top = L.lanesL[0].lane.y - 8;
    if (y < top || y > L.axisL + 40 || x < d0.x - 8 || x > d0.x + d0.w + 8) {
      return null;
    }
    return ((x - d0.x) / d0.w) * DURATION;
  };
  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const t = timeAt(e);
    if (t === null) return;
    const inside = t >= win.s && t <= win.s + win.len;
    drag.current = { offset: inside ? t - win.s : win.len / 2 };
    e.currentTarget.setPointerCapture(e.pointerId);
    onPointerMove(e);
  };
  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!drag.current || !L) return;
    const box = e.currentTarget.getBoundingClientRect();
    const d0 = L.lanesL[0].data;
    const t = ((e.clientX - box.left - d0.x) / d0.w) * DURATION;
    const next = {
      s: clamp(t - drag.current.offset, 0, DURATION - win.len),
      len: win.len,
    };
    manual.current = { win: next, at: performance.now() };
    blend.current = null;
    setWin(next);
  };
  const onPointerUp = () => {
    if (!drag.current) return;
    drag.current = null;
    if (manual.current) manual.current.at = performance.now();
  };

  return (
    <div ref={viewRef}>
      <div ref={sizeRef} className="w-full">
        {L && (
          <svg
            width={L.width}
            height={L.height}
            viewBox={`0 0 ${L.width} ${L.height}`}
            role="img"
            aria-label="A Data object with spikes, lfp, cursor, trials and units fields. A dashed window moves along the recording; the sliced view on the right shows every field cropped to that window, with time starting at zero, and the units table unchanged."
            className="block touch-pan-y select-none"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
          >
            <RecordingSide L={L} rec={rec} />
            <WindowOverlay L={L} win={win} />
            <Middle L={L} win={win} />
            <SlicedSide L={L} rec={rec} win={win} />
          </svg>
        )}
      </div>
    </div>
  );
}

export default DataFormatFigure;
