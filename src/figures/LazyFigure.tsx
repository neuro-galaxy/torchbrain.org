// Lazy loading. The last four lines of the paper's listing run in
// turn. Opening and slicing read nothing; each field access reads that field,
// inside the window only.

import { useMemo, useRef, useState, type ReactNode } from "react";
import {
  BOX,
  GHOST,
  GHOST_FILL,
  INK,
  MUTE,
  RULE,
  TRACE,
  TRIAL_FILL,
  TYPES,
  WINDOW_TINT,
  WINDOW_TINT_ALPHA,
  type TypeKey,
} from "../lib/colors";
import {
  useElementWidth,
  useInView,
  useInterval,
  useShouldAnimate,
} from "../lib/hooks";
import {
  countEvents,
  countSamples,
  makeReachRecording,
  type ReachRecording,
} from "../lib/synth";
import { MONO, SANS, crisp, spikeTicks, tracePath, type Box } from "./draw";

const DURATION = 20;
const T0 = 8.0;
const T1 = 10.5; // an eighth of the recording, so the read region is easy to see

const LAZY_LINES = [
  'data = Data.load("recording.h5")',
  "window = data.slice(8.0, 10.5)",
  "window.cursor.vel",
  "window.spikes.timestamps",
];

// Milliseconds into each loop at which each line runs, and the loop length.
// Short first steps, so a field shows its read region most of the time.
const STEP_AT = [300, 1300, 2300, 3700];
const LOOP_MS = 10000;
const START_MS = 2400; // the first frame already shows a field read

type FieldKey = "spikes" | "lfp" | "cursor" | "trials" | "units";

interface Field {
  key: FieldKey;
  type: TypeKey;
  typeName: string;
  attrs: string[];
  readAt?: number; // step that reads it
  readAttr?: string;
}

const FIELDS: Field[] = [
  {
    key: "spikes",
    type: "irregular",
    typeName: "IrregularTimeSeries",
    attrs: ["timestamps", "unit_index"],
    readAt: 3,
    readAttr: "timestamps",
  },
  {
    key: "lfp",
    type: "regular",
    typeName: "RegularTimeSeries",
    attrs: ["voltage"],
  },
  {
    key: "cursor",
    type: "regular",
    typeName: "RegularTimeSeries",
    attrs: ["vel"],
    readAt: 2,
    readAttr: "vel",
  },
  {
    key: "trials",
    type: "interval",
    typeName: "Interval",
    attrs: ["start", "end"],
  },
  {
    key: "units",
    type: "arraydict",
    typeName: "ArrayDict",
    attrs: ["id", "region"],
  },
];

const NUM_ARRAYS = FIELDS.reduce((n, f) => n + f.attrs.length, 0);

function fieldData(
  f: Field,
  rec: ReachRecording,
  t0: number,
  t1: number,
  area: Box,
  color: string,
  fill: string,
) {
  if (f.key === "spikes") {
    return (
      <path
        d={spikeTicks(rec.spikeTimes, rec.spikeUnits, t0, t1, area, 4)}
        stroke={color}
        strokeWidth={1}
        shapeRendering="crispEdges"
      />
    );
  }
  if (f.key === "lfp") {
    return (
      <path
        d={tracePath(
          rec.lfp[0],
          rec.lfpRate,
          t0,
          t1,
          area.x,
          area.w,
          area.y + area.h / 2,
          area.h * 0.34,
        )}
        fill="none"
        stroke={color}
        strokeWidth={0.8}
        strokeLinejoin="round"
      />
    );
  }
  if (f.key === "cursor") {
    const mid = area.y + area.h / 2;
    const amp = area.h * 0.46;
    return (
      <g fill="none" strokeWidth={1.3} strokeLinejoin="round">
        {[1, 0].map((c) => (
          <path
            key={c}
            d={tracePath(
              rec.handVel[c],
              rec.handRate,
              t0,
              t1,
              area.x,
              area.w,
              mid,
              amp,
            )}
            stroke={color}
            strokeOpacity={c ? 0.5 : 1}
          />
        ))}
      </g>
    );
  }
  if (f.key === "trials") {
    const sx = area.w / (t1 - t0);
    return rec.trials
      .filter((iv) => iv.end > t0 && iv.start < t1)
      .map((iv, i) => (
        <rect
          key={i}
          x={area.x + (iv.start - t0) * sx}
          y={area.y + 3}
          width={(iv.end - iv.start) * sx}
          height={area.h - 6}
          rx={2}
          fill={fill}
          stroke={color}
          strokeWidth={1}
        />
      ));
  }
  return null;
}

interface Geometry {
  width: number;
  height: number;
  labelW: number;
  rows: { field: Field; lane: Box; data: Box }[];
  axis: number;
  tally: number;
  narrow: boolean;
}

function geometry(W: number): Geometry {
  const narrow = W < 560;
  const labelW = narrow ? 0 : 184;
  const pad = narrow ? 10 : 14;
  let y = 52;
  const rows = FIELDS.map((field) => {
    const h = field.key === "units" ? 34 : narrow ? 50 : 40;
    const lane = { x: pad, y, w: W - 2 * pad, h };
    const top = narrow ? 22 : 7;
    const data = {
      x: pad + (narrow ? 10 : labelW),
      y: y + top,
      w: lane.w - (narrow ? 20 : labelW + 14),
      h: h - top - 7,
    };
    y += h + 7;
    return { field, lane, data };
  });
  const axis = y + 4;
  const tally = axis + 32;
  return {
    width: W,
    height: tally + (narrow ? 96 : 78),
    labelW,
    rows,
    axis,
    tally,
    narrow,
  };
}

/** `intro` (the section's words) sits above the four lines, beside the file. */
function LazyFigure({ intro }: { intro?: ReactNode }) {
  const [nearRef, near] = useInView<HTMLDivElement>({
    once: true,
    rootMargin: "800px",
  });
  const [viewRef, animate, reduced] = useShouldAnimate<HTMLDivElement>({
    threshold: 0.25,
  });
  const [sizeRef, width] = useElementWidth<HTMLDivElement>();
  const rec = useMemo(
    () => (near ? makeReachRecording(22, DURATION, 4, 1, 1000) : null),
    [near],
  );

  const [elapsed, setElapsed] = useState(START_MS);
  const elapsedRef = useRef(START_MS);
  useInterval(
    () => {
      elapsedRef.current = (elapsedRef.current + 100) % LOOP_MS;
      setElapsed(elapsedRef.current);
    },
    animate ? 100 : null,
  );
  // Which line has run (-1: none yet). Without motion, show the end state.
  const step = reduced ? 3 : STEP_AT.filter((t) => elapsed >= t).length - 1;
  const fading = !reduced && elapsed > LOOP_MS - 600;

  const G = useMemo(() => (width > 0 ? geometry(width) : null), [width]);
  // The gray, unread data does not change: draw it once.
  const ghosts = useMemo(
    () =>
      G && rec
        ? G.rows.map(({ field, data }) =>
            fieldData(field, rec, 0, DURATION, data, GHOST, "#e4e6e9"),
          )
        : null,
    [G, rec],
  );
  const litData = useMemo(
    () =>
      G && rec
        ? G.rows.map(({ field, data }) =>
            fieldData(
              field,
              rec,
              T0 - 0.5,
              T1 + 0.5,
              {
                ...data,
                x: data.x + (T0 - 0.5) * (data.w / DURATION),
                w: (data.w / DURATION) * (T1 - T0 + 1),
              },
              field.key === "spikes" ? INK : TRACE,
              TRIAL_FILL,
            ),
          )
        : null,
    [G, rec],
  );
  const nSpikes = rec ? countEvents(rec.spikeTimes, T0, T1) : 0;
  const nCursor = rec
    ? countSamples(rec.handRate, rec.handVel[0].length, T0, T1)
    : 0;

  const reads = [
    {
      at: 2,
      name: "cursor.vel",
      shape: `(${nCursor}, 2)`,
      type: "regular" as const,
    },
    {
      at: 3,
      name: "spikes.timestamps",
      shape: `(${nSpikes},)`,
      type: "irregular" as const,
    },
  ].filter((r) => step >= r.at);

  return (
    <div
      ref={nearRef}
      className="grid gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] lg:gap-12"
    >
      {/* the section's words, then the four lines, run in turn */}
      <div ref={viewRef} className="flex flex-col justify-between gap-8">
        {intro}
        <ol className="drawn flex flex-col gap-1 p-2.5 font-mono text-[12.5px] leading-[1.6]">
          {LAZY_LINES.map((line, i) => {
            const ran = step >= i && !fading;
            const active = step === i && !fading;
            return (
              <li
                key={line}
                className={`rounded-[5px] border px-3 py-2 transition-[color,border-color,background-color] duration-300 ${
                  active
                    ? "border-ink bg-[#fbeebf] text-ink"
                    : ran
                      ? "border-transparent text-ink"
                      : "border-transparent text-faint"
                }`}
              >
                <div className="truncate">{line}</div>
              </li>
            );
          })}
        </ol>
      </div>

      {/* the file on disk */}
      <div
        ref={sizeRef}
        className="min-w-0"
        style={G ? { height: G.height } : { minHeight: 360 }}
      >
        {G && rec && (
          <svg
            width={G.width}
            height={G.height}
            viewBox={`0 0 ${G.width} ${G.height}`}
            className="block"
            role="img"
            aria-label="recording.h5 on disk, with fields spikes, lfp, cursor, trials and units drawn in gray. After window.cursor.vel and window.spikes.timestamps run, only those two fields are drawn in color, and only inside the window from 8 to 10.5 seconds."
          >
            <rect
              x={1}
              y={1}
              width={G.width - 2}
              height={G.height - 2}
              rx={14}
              fill={BOX}
              stroke={INK}
              strokeWidth={2}
            />
            <text
              x={G.narrow ? 14 : 20}
              y={34}
              fontFamily={MONO}
              fontSize={G.narrow ? 17 : 20}
              fontWeight={700}
              fill={INK}
            >
              recording.h5
              <tspan
                dx={12}
                fontFamily={SANS}
                fontSize={13}
                fontWeight={400}
                fill={MUTE}
              >
                {step < 0 || fading ? "on disk" : "opened lazily"}
              </tspan>
            </text>

            {G.rows.map(({ field, lane, data }) => {
              const lit =
                field.readAt !== undefined && step >= field.readAt && !fading;
              const colors = TYPES[field.type];
              const sx = data.w / DURATION;
              const wx = data.x + T0 * sx;
              const ww = (T1 - T0) * sx;
              const clipId = `lazy-clip-${field.key}`;
              return (
                <g key={field.key}>
                  <rect
                    x={lane.x + 0.75}
                    y={lane.y + 0.75}
                    width={lane.w - 1.5}
                    height={lane.h - 1.5}
                    rx={6}
                    fill={GHOST_FILL}
                    stroke={lit ? INK : GHOST}
                    strokeWidth={1.5}
                    style={{ transition: "stroke 400ms" }}
                  />
                  {ghosts?.[G.rows.findIndex((r) => r.field === field)]}
                  {field.key === "units" && (
                    <text
                      x={data.x}
                      y={data.y + data.h / 2 + 4}
                      fontFamily={MONO}
                      fontSize={11}
                      fill={MUTE}
                    >
                      id, region
                    </text>
                  )}
                  <clipPath id={clipId}>
                    <rect x={wx} y={lane.y} width={ww} height={lane.h} />
                  </clipPath>
                  <g
                    clipPath={`url(#${clipId})`}
                    style={{
                      opacity: lit ? 1 : 0,
                      transition: "opacity 450ms",
                    }}
                  >
                    <rect
                      x={wx}
                      y={lane.y + 1.5}
                      width={ww}
                      height={lane.h - 3}
                      fill={colors.fill}
                    />
                    {litData?.[G.rows.findIndex((r) => r.field === field)]}
                  </g>
                </g>
              );
            })}

            {/* the slice's window */}
            {(() => {
              const d0 = G.rows[0].data;
              const sx = d0.w / DURATION;
              const top = G.rows[0].lane.y - 5;
              const bottom = G.rows[3].lane.y + G.rows[3].lane.h + 5;
              const shown = step >= 1 && !fading;
              const cx = d0.x + ((T0 + T1) / 2) * sx;
              const w = (T1 - T0) * sx;
              return (
                <g
                  style={{
                    opacity: shown ? 1 : 0,
                    transform: `scaleX(${shown ? 1 : 0.1})`,
                    transformOrigin: `${cx}px 0px`,
                    transition:
                      "opacity 350ms, transform 450ms cubic-bezier(0.2, 0.8, 0.2, 1)",
                  }}
                >
                  <rect
                    x={cx - w / 2}
                    y={top}
                    width={w}
                    height={bottom - top}
                    fill={WINDOW_TINT}
                    fillOpacity={WINDOW_TINT_ALPHA * 0.7}
                    style={{ mixBlendMode: "multiply" }}
                  />
                  <rect
                    x={cx - w / 2}
                    y={top}
                    width={w}
                    height={bottom - top}
                    fill="none"
                    stroke={INK}
                    strokeWidth={1.5}
                    strokeDasharray="4 3"
                  />
                </g>
              );
            })()}

            {G.rows.map(({ field, lane }) => {
              const lit =
                field.readAt !== undefined && step >= field.readAt && !fading;
              const colors = TYPES[field.type];
              return (
                <g key={field.key}>
                  <text
                    x={lane.x + (G.narrow ? 10 : 14)}
                    y={
                      G.narrow || field.key === "units"
                        ? lane.y + (G.narrow ? 16 : lane.h / 2 + 4)
                        : lane.y + 17
                    }
                    fontFamily={MONO}
                    fontSize={12.5}
                    fill={lit ? INK : MUTE}
                    stroke={G.narrow ? GHOST_FILL : "none"}
                    strokeWidth={4}
                    style={{ paintOrder: "stroke", transition: "fill 400ms" }}
                  >
                    <tspan fontWeight={700}>{field.key}</tspan>
                    {field.attrs.map((a, i) => {
                      const read = lit && a === field.readAttr;
                      const twoLines = !G.narrow && field.key !== "units";
                      return (
                        <tspan
                          key={a}
                          x={twoLines && i === 0 ? lane.x + 14 : undefined}
                          dy={twoLines && i === 0 ? 15 : undefined}
                          dx={!twoLines && i === 0 ? 8 : undefined}
                          fontSize={twoLines ? 11.5 : undefined}
                          fill={read ? colors.ink : undefined}
                          fontWeight={read ? 700 : 400}
                        >
                          {i === 0 ? "." : ", ."}
                          {a}
                        </tspan>
                      );
                    })}
                  </text>
                </g>
              );
            })}

            {/* time axis */}
            {(() => {
              const d0 = G.rows[0].data;
              const sx = d0.w / DURATION;
              const ax = G.axis;
              return (
                <g
                  fontFamily={MONO}
                  fontSize={10.5}
                  fill={MUTE}
                  className="tnum"
                >
                  <path
                    d={`M${d0.x} ${crisp(ax)}H${d0.x + d0.w}`}
                    stroke={MUTE}
                    strokeWidth={1}
                  />
                  <path
                    d={Array.from(
                      { length: DURATION / 5 + 1 },
                      (_, k) => `M${crisp(d0.x + 5 * k * sx)} ${ax}v4`,
                    ).join("")}
                    stroke={MUTE}
                    strokeWidth={1}
                    shapeRendering="crispEdges"
                  />
                  {Array.from({ length: DURATION / 5 + 1 }, (_, k) => (
                    <text
                      key={k}
                      x={d0.x + 5 * k * sx}
                      y={ax + 16}
                      textAnchor={
                        k === 0
                          ? "start"
                          : k === DURATION / 5
                            ? "end"
                            : "middle"
                      }
                    >
                      {k === DURATION / 5 ? `${5 * k} s` : 5 * k}
                    </text>
                  ))}
                </g>
              );
            })()}

            {/* what has been read */}
            <g>
              <path
                d={`M14 ${crisp(G.tally - 8)}H${G.width - 14}`}
                stroke={RULE}
                strokeWidth={1}
              />
              <text
                x={G.narrow ? 14 : 20}
                y={G.tally + 12}
                fontFamily={SANS}
                fontSize={13}
                fill={MUTE}
              >
                read from disk{" "}
                <tspan fill={INK} fontWeight={600} className="tnum">
                  {reads.length} of {NUM_ARRAYS} arrays,{" "}
                  {reads.length ? `${T1 - T0} s` : "0 s"} of {DURATION} s
                </tspan>
              </text>
              {reads.length === 0 ? (
                <text
                  x={G.narrow ? 14 : 20}
                  y={G.tally + 34}
                  fontFamily={MONO}
                  fontSize={12}
                  fill={MUTE}
                >
                  nothing yet
                </text>
              ) : (
                reads.map((r, i) => (
                  <text
                    key={r.name}
                    x={G.narrow ? 14 : 20}
                    y={G.tally + 34 + i * 18}
                    fontFamily={MONO}
                    fontSize={12}
                    fill={TYPES[r.type].ink}
                  >
                    {r.name}
                    <tspan fill={MUTE} dx={8} className="tnum">
                      {r.shape}
                    </tspan>
                  </text>
                ))
              )}
            </g>
          </svg>
        )}
      </div>
    </div>
  );
}

export default LazyFigure;
