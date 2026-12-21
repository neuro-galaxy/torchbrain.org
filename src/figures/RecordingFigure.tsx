// One recording drawn as the library's diagrams draw it: a `Data` box with one
// pastel lane per field. The "Why" slide shows it whole; the slice slide adds
// a dashed window and, below, the sliced view that `data.slice(start, end)`
// returns, recomputed from the same synthetic data on every frame.

import { memo, type ReactNode } from "react";
import {
  INK,
  MUTE,
  TICK,
  TRACE,
  TRACE_2,
  TRIAL_FILL,
  TRIAL_LINE,
  TYPES,
  WINDOW_TINT,
  WINDOW_TINT_ALPHA,
} from "../lib/colors";
import type { ReachRecording } from "../lib/synth";
import {
  DURATION,
  LANES,
  NUM_UNITS,
  windowRect,
  type LaneKey,
  type Layout,
  type Lane,
  type Panel,
  type Win,
} from "./recording";
import {
  MONO,
  crisp,
  overlapping,
  spikeTicks,
  tracePath,
  type Box,
} from "./draw";
import { Arrowhead, LaneFrame, LaneLabel, OuterBox } from "./parts";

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
): ReactNode {
  if (key === "spikes") {
    return (
      <path
        d={spikeTicks(rec.spikeTimes, rec.spikeUnits, t0, t1, data, NUM_UNITS)}
        stroke={TICK}
        strokeWidth={1}
        shapeRendering="crispEdges"
      />
    );
  }
  if (key === "lfp") {
    const amp = data.h / 4.4;
    return (
      <g fill="none" strokeLinejoin="round" strokeWidth={1.1}>
        {[1, 0].map((ch) => (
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
  if (key === "hand") {
    const amp = data.h * 0.46;
    const mid = data.y + data.h / 2;
    return (
      <g fill="none" strokeWidth={1.3} strokeLinejoin="round">
        {[1, 0].map((c) => (
          <path
            key={c}
            stroke={c ? TRACE_2 : TRACE}
            d={tracePath(
              rec.handVel[c],
              rec.handRate,
              t0,
              t1,
              data.x,
              data.w,
              mid,
              amp,
            )}
          />
        ))}
      </g>
    );
  }
  // Trials: whole intervals that overlap the window (Interval.slice does not
  // clip them), cut at the edge of the plot with an open end.
  const sx = data.w / (t1 - t0);
  const y = data.y + 1;
  const h = data.h - 2;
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
          rx={2.5}
          fill={TRIAL_FILL}
          stroke={TRIAL_LINE}
          strokeWidth={1.2}
        />
      );
    }
    const d = [
      `M${xa} ${y}L${xb} ${y}`,
      cutR ? "" : `L${xb} ${y + h}`,
      `M${xb} ${y + h}L${xa} ${y + h}`,
      cutL ? "" : `L${xa} ${y}`,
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

function Lanes({
  L,
  P,
  rec,
  t0,
  t1,
  labels,
  open,
  clip,
}: {
  L: Layout;
  P: Panel;
  rec: ReachRecording;
  t0: number;
  t1: number;
  labels: (i: number) => { name: string; sub: string; extra?: string };
  open?: boolean;
  clip: string;
}) {
  return (
    <>
      {LANES.map((spec, i) => {
        const { lane, data } = P.lanes[i];
        const lab = labels(i);
        return (
          <g key={spec.key}>
            <LaneFrame lane={lane} type={spec.type} />
            {L.wide ? (
              <LaneLabel
                x={lane.x + 12}
                y={lane.y + lane.h / 2}
                name={lab.name}
                type={spec.type}
                typeName={lab.sub}
                extra={lab.extra}
                inline={lane.h < 34}
              />
            ) : (
              <text
                x={lane.x + 2}
                y={lane.y - 6}
                fontFamily={MONO}
                fontSize={12}
                fontWeight={700}
                fill={INK}
              >
                {lab.name}
                <tspan
                  dx={8}
                  fontSize={11}
                  fontWeight={400}
                  fill={TYPES[spec.type].ink}
                >
                  {lab.sub}
                </tspan>
                {lab.extra && (
                  <tspan dx={6} fontSize={11} fontWeight={400} fill={MUTE}>
                    {lab.extra}
                  </tspan>
                )}
              </text>
            )}
            <clipPath id={`${clip}-${i}`}>
              <rect
                x={data.x - 1}
                y={lane.y}
                width={data.w + 2}
                height={lane.h}
              />
            </clipPath>
            <g clipPath={`url(#${clip}-${i})`}>
              {laneContent(spec.key, rec, t0, t1, data, open)}
            </g>
          </g>
        );
      })}
    </>
  );
}

function TimeAxis({
  P,
  ticks,
  labels,
}: {
  P: Panel;
  ticks: number[]; // x positions
  labels: { x: number; text: string; anchor?: "start" | "middle" | "end" }[];
}) {
  const d0 = P.lanes[0].data;
  const ax = crisp(P.axis);
  return (
    <g
      fontFamily={MONO}
      fontSize={11}
      fill={MUTE}
      style={{ fontVariantNumeric: "tabular-nums" }}
    >
      <path
        d={`M${d0.x} ${ax}H${d0.x + d0.w + 4}`}
        stroke={INK}
        strokeWidth={1.2}
      />
      <Arrowhead x={d0.x + d0.w + 11} y={ax} dir="right" size={8} />
      <path
        d={ticks.map((x) => `M${crisp(x)} ${ax}v4`).join("")}
        stroke={INK}
        strokeWidth={1}
        shapeRendering="crispEdges"
      />
      {labels.map((l, i) => (
        <text key={i} x={l.x} y={ax + 16} textAnchor={l.anchor ?? "middle"}>
          {l.text}
        </text>
      ))}
    </g>
  );
}

function UnitsLane({ L, units }: { L: Layout; units: Lane }) {
  const { lane, data } = units;
  const cols = [0, 0.2, 0.4].map((f) => data.x + f * Math.min(data.w, 520));
  const rows = [
    ["0", "M1", "SU"],
    ["1", "M1", "MU"],
  ];
  return (
    <g>
      <LaneFrame lane={lane} type="arraydict" />
      {L.wide ? (
        <LaneLabel
          x={lane.x + 12}
          y={lane.y + lane.h / 2}
          name="units"
          type="arraydict"
          typeName="ArrayDict"
        />
      ) : (
        <LaneLabel
          x={lane.x + 10}
          y={lane.y + lane.h / 2}
          name="units"
          type="arraydict"
          typeName="ArrayDict"
        />
      )}
      <g fontFamily={MONO} fontSize={11} fill={INK}>
        {["id", "region", "type"].map((h, i) => (
          <text key={h} x={cols[i]} y={data.y + 11} fontWeight={700}>
            {h}
          </text>
        ))}
        <path
          d={`M${data.x} ${crisp(data.y + 16)}H${cols[2] + 60}`}
          stroke={TYPES.arraydict.ink}
          strokeOpacity={0.45}
          strokeWidth={1}
        />
        {rows.map((row, r) =>
          row.map((v, i) => (
            <text key={`${r}-${i}`} x={cols[i]} y={data.y + 29 + r * 13}>
              {v}
            </text>
          )),
        )}
        {L.wide && (
          <text
            x={cols[2] + 90}
            y={data.y + 29}
            fontFamily="Inter, ui-sans-serif, system-ui, sans-serif"
            fontSize={12}
            fill={MUTE}
          >
            No time axis: static facts about each neuron.
          </text>
        )}
      </g>
    </g>
  );
}

const DataSide = memo(function DataSide({
  L,
  rec,
  note,
}: {
  L: Layout;
  rec: ReachRecording;
  note: string;
}) {
  const P = L.data;
  const d0 = P.lanes[0].data;
  const sx = d0.w / DURATION;
  const every = d0.w < 420 ? 4 : 2;
  return (
    <g>
      <OuterBox
        box={P.box}
        title="Data"
        note={L.wide ? note : undefined}
        size={L.wide ? 22 : 19}
      />
      <Lanes
        L={L}
        P={P}
        rec={rec}
        t0={0}
        t1={DURATION}
        clip="rec-full"
        labels={(i) => ({
          name: LANES[i].key,
          sub: LANES[i].typeName,
          extra: LANES[i].rate,
        })}
      />
      <TimeAxis
        P={P}
        ticks={Array.from({ length: DURATION + 1 }, (_, s) => d0.x + s * sx)}
        labels={Array.from({ length: DURATION / every + 1 }, (_, k) => ({
          x: d0.x + every * k * sx,
          text: k * every === DURATION ? `${DURATION} s` : `${k * every}`,
        }))}
      />
      {P.units && <UnitsLane L={L} units={P.units} />}
    </g>
  );
});

/** The whole recording, as a `Data` box (the "Why" slide). */
export function WholeRecording({ L, rec }: { L: Layout; rec: ReachRecording }) {
  return (
    <svg
      width={L.width}
      height={L.height}
      viewBox={`0 0 ${L.width} ${L.height}`}
      role="img"
      aria-label="One recording as a Data object: spike times, two LFP channels at 250 Hz, hand velocity at 100 Hz and trial intervals on one 12 second timeline, plus a static table of units."
      className="block"
    >
      <DataSide L={L} rec={rec} note="one recording, stored in one HDF5 file" />
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/* The slice figure                                                           */
/* -------------------------------------------------------------------------- */

export function SliceFigure({
  L,
  rec,
  win,
  counts,
}: {
  L: Layout;
  rec: ReachRecording;
  win: Win;
  counts: string[];
}) {
  const S = L.sliced!;
  const { x0, x1, top, bottom } = windowRect(L, win);
  const len = win.b - win.a;
  const sd0 = S.lanes[0].data;
  const ssx = sd0.w / len;
  const tick = len > 3 ? 1 : 0.5;

  // Zoom lines, from the window to the sliced view, in the gap between boxes.
  const gy0 = L.data.box.y + L.data.box.h + 3;
  const gy1 = S.box.y - 3;
  const lx = (y: number, xa: number, xb: number) =>
    xa + ((xb - xa) * (y - gy0)) / (gy1 - gy0);
  const midY = (gy0 + gy1) / 2;
  const label = `data.slice(${win.a.toFixed(2)}, ${win.b.toFixed(2)})`;
  const labelW = label.length * 7.5 + 16;
  const cx = Math.min(
    L.width - labelW / 2 - 2,
    Math.max(
      labelW / 2 + 2,
      (lx(midY, x0, sd0.x) + lx(midY, x1, sd0.x + sd0.w)) / 2,
    ),
  );

  return (
    <>
      <DataSide L={L} rec={rec} note="one recording, 12 s" />

      {/* the window: one span on laptops; on phones, one per lane, so the
          label lines between lanes stay clear */}
      {(L.wide
        ? [[top, bottom]]
        : L.data.lanes.map(({ lane }, i, all) => [
            lane.y - 3,
            i === all.length - 1 ? bottom : lane.y + lane.h + 3,
          ])
      ).map(([y0, y1], i) => (
        <g key={i}>
          <rect
            x={x0}
            y={y0}
            width={Math.max(1, x1 - x0)}
            height={y1 - y0}
            fill={WINDOW_TINT}
            fillOpacity={WINDOW_TINT_ALPHA}
            style={{ mixBlendMode: "multiply" }}
          />
          <rect
            x={x0}
            y={y0}
            width={Math.max(1, x1 - x0)}
            height={y1 - y0}
            fill="none"
            stroke={INK}
            strokeWidth={1.5}
            strokeDasharray="5 4"
          />
        </g>
      ))}
      {[x0, x1].map((x, i) => (
        <rect
          key={i}
          x={x - 2.5}
          y={(top + bottom) / 2 - 11}
          width={5}
          height={22}
          rx={2.5}
          fill={INK}
        />
      ))}

      {/* zoom: the window opens into the sliced view */}
      <path
        d={`M${x0} ${gy0}L${sd0.x} ${gy1}M${x1} ${gy0}L${sd0.x + sd0.w} ${gy1}`}
        stroke={MUTE}
        strokeWidth={1}
        strokeDasharray="3 3"
        fill="none"
      />
      <rect
        x={cx - labelW / 2}
        y={midY - 12}
        width={labelW}
        height={24}
        rx={5}
        fill="#fff"
        stroke={INK}
        strokeWidth={1.5}
      />
      <text
        x={cx}
        y={midY + 4.5}
        textAnchor="middle"
        fontFamily={MONO}
        fontSize={12.5}
        fontWeight={700}
        fill={INK}
        style={{ fontVariantNumeric: "tabular-nums" }}
      >
        {label}
      </text>

      {/* the sliced view */}
      <OuterBox
        box={S.box}
        title="window"
        note={L.wide ? "every field cropped to the same window" : undefined}
        size={L.wide ? 19 : 17}
      />
      <Lanes
        L={L}
        P={S}
        rec={rec}
        t0={win.a}
        t1={win.b}
        open
        clip="rec-slice"
        labels={(i) => ({ name: LANES[i].key, sub: counts[i] })}
      />
      <TimeAxis
        P={S}
        ticks={Array.from(
          { length: Math.floor(len / tick + 1e-6) + 1 },
          (_, k) => sd0.x + k * tick * ssx,
        )}
        labels={[
          { x: sd0.x, text: "0", anchor: "middle" },
          {
            x: sd0.x + sd0.w,
            text: `${len.toFixed(2)} s`,
            anchor: "end",
          },
        ]}
      />
    </>
  );
}
