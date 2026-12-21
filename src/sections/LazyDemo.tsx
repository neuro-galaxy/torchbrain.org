import { memo, useMemo, useRef, useState, type ReactNode } from "react";
import Code from "../components/Code";
import { Eyebrow, Lead, More, Slide, Title } from "../components/Section";
import {
  FAINT,
  GHOST,
  GHOST_FILL,
  GHOST_LINE,
  INK,
  TICK,
  TRACE,
  TRACE_2,
  TRIAL_FILL,
  TRIAL_LINE,
  TYPES,
  WINDOW_TINT,
  type TypeKey,
} from "../lib/colors";
import {
  MONO,
  overlapping,
  spikeTicks,
  tracePath,
  type Box,
} from "../figures/draw";
import { LINKS } from "../lib/content";
import {
  TALL,
  useElementWidth,
  useInView,
  useInterval,
  useMediaQuery,
  useShouldAnimate,
} from "../lib/hooks";
import { mulberry32 } from "../lib/random";
import {
  countEvents,
  countSamples,
  lowerBound,
  makeReachRecording,
  type ReachRecording,
} from "../lib/synth";

const DURATION = 16; // seconds in the file
const WIN_LEN = 2;

// Times (ms into each loop) at which each line of code runs, and the loop length.
// The first two lines read nothing, so they pass quickly; the reads linger.
const STEP_AT = [300, 1300, 2300, 4100];
const LOOP_MS = 9400;
const READ_MS = 900; // how long reading a field takes in the animation

interface Field {
  key: string;
  type: TypeKey;
  kind: "times" | "units" | "lfp" | "hand" | "intervals";
  readAt?: number; // step that reads it
}

const FIELDS: Field[] = [
  { key: "spikes.timestamps", type: "irregular", kind: "times", readAt: 2 },
  { key: "spikes.unit_index", type: "irregular", kind: "units" },
  { key: "lfp.raw", type: "regular", kind: "lfp" },
  { key: "hand.vel", type: "regular", kind: "hand", readAt: 3 },
  { key: "trials", type: "interval", kind: "intervals" },
];
const ROWS = 6; // units in the file

interface LazyLayout {
  wide: boolean;
  width: number;
  height: number;
  lanes: { lane: Box; data: Box }[];
}

function lazyLayout(W: number, tall: boolean): LazyLayout {
  const wide = W >= 520;
  const labelCol = 168;
  const h = tall ? 40 : 34;
  const lanes: LazyLayout["lanes"] = [];
  let y = 4;
  for (let i = 0; i < FIELDS.length; i++) {
    if (!wide) y += 18;
    const lane = { x: 0, y, w: W, h };
    const dx = wide ? labelCol : 10;
    lanes.push({ lane, data: { x: dx, y: y + 6, w: W - dx - 12, h: h - 12 } });
    y += h + (tall ? 8 : 6);
  }
  return { wide, width: W, height: y + 2, lanes };
}

/** One field's data over [t0, t1), drawn in `color`. */
function fieldData(
  field: Field,
  rec: ReachRecording,
  t0: number,
  t1: number,
  data: Box,
  color: string,
  soft: string,
  key: string,
): ReactNode {
  if (field.kind === "times" || field.kind === "units") {
    const sx = data.w / (t1 - t0);
    const i0 = lowerBound(rec.spikeTimes, t0);
    const i1 = lowerBound(rec.spikeTimes, t1);
    if (field.kind === "times") {
      return (
        <path
          key={key}
          d={spikeTicks(rec.spikeTimes, rec.spikeUnits, t0, t1, data, ROWS)}
          stroke={color}
          strokeWidth={1}
          shapeRendering="crispEdges"
        />
      );
    }
    // unit_index: one dot per spike, at the height of its unit
    let d = "";
    for (let i = i0; i < i1; i++) {
      const x = data.x + (rec.spikeTimes[i] - t0) * sx;
      const y =
        data.y +
        data.h -
        1 -
        (rec.spikeUnits[i] / (rec.numUnits - 1)) * (data.h - 2);
      d += `M${x.toFixed(1)} ${y.toFixed(1)}h1.6`;
    }
    return <path key={key} d={d} stroke={color} strokeWidth={1.6} />;
  }
  if (field.kind === "lfp" || field.kind === "hand") {
    const isLfp = field.kind === "lfp";
    const mid = data.y + data.h / 2;
    const amp = data.h * (isLfp ? 0.4 : 0.46);
    return (
      <g key={key} fill="none" strokeWidth={1.1} strokeLinejoin="round">
        {!isLfp && (
          <path
            stroke={soft}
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
          />
        )}
        <path
          stroke={color}
          d={
            isLfp
              ? tracePath(
                  rec.lfp[0],
                  rec.lfpRate,
                  t0,
                  t1,
                  data.x,
                  data.w,
                  mid,
                  amp,
                )
              : tracePath(
                  rec.handVel[0],
                  rec.handRate,
                  t0,
                  t1,
                  data.x,
                  data.w,
                  mid,
                  amp,
                )
          }
        />
      </g>
    );
  }
  const sx = data.w / (t1 - t0);
  return (
    <g key={key}>
      {overlapping(rec.trials, t0, t1).map((tr, i) => (
        <rect
          key={i}
          x={data.x + (tr.start - t0) * sx}
          y={data.y + 2}
          width={(tr.end - tr.start) * sx}
          height={data.h - 4}
          rx={1.5}
          fill={soft}
          stroke={color}
          strokeWidth={1}
        />
      ))}
    </g>
  );
}

/** What a field looks like once its window has been read. */
const INKS: Record<Field["kind"], [string, string]> = {
  times: [TICK, TICK],
  units: [TICK, TICK],
  lfp: [TRACE, TRACE_2],
  hand: [TRACE, TRACE_2],
  intervals: [TRIAL_LINE, TRIAL_FILL],
};

/** The file, its fields, and the window as it is read. */
const FileLanes = memo(function FileLanes({
  L,
  rec,
}: {
  L: LazyLayout;
  rec: ReachRecording;
}) {
  return (
    <>
      {FIELDS.map((f, i) => {
        const { lane, data } = L.lanes[i];
        return (
          <g key={f.key}>
            <rect
              x={lane.x + 0.6}
              y={lane.y + 0.6}
              width={lane.w - 1.2}
              height={lane.h - 1.2}
              rx={6}
              fill={GHOST_FILL}
              stroke={GHOST_LINE}
              strokeWidth={1.2}
            />
            {fieldData(f, rec, 0, DURATION, data, GHOST, "#e3e5e8", "ghost")}
          </g>
        );
      })}
    </>
  );
});

function LazyDemo() {
  const [nearRef, near] = useInView<HTMLDivElement>({
    once: true,
    rootMargin: "600px",
  });
  const [viewRef, animate, reduced] = useShouldAnimate<HTMLDivElement>({
    threshold: 0.3,
  });
  const rec = useMemo(
    () => (near ? makeReachRecording(11, DURATION, ROWS, 1) : null),
    [near],
  );
  const [sizeRef, width] = useElementWidth<HTMLDivElement>();
  const tall = useMediaQuery(TALL);
  const L = useMemo(
    () => (width > 0 ? lazyLayout(width, tall) : null),
    [width, tall],
  );

  // The first view starts just after the spike times were read, so the slide
  // opens on a colored, read region rather than an empty file.
  const FIRST = STEP_AT[2] + READ_MS + 300;
  const [elapsed, setElapsed] = useState(FIRST);
  const elapsedRef = useRef(FIRST);
  const rng = useRef(mulberry32(5));
  const [start, setStart] = useState(7);

  useInterval(
    () => {
      let next = elapsedRef.current + 50;
      if (next >= LOOP_MS) {
        next = 0;
        setStart(Math.round(1 + rng.current() * (DURATION - 4)));
      }
      elapsedRef.current = next;
      setElapsed(next);
    },
    animate ? 50 : null,
  );

  // Which line has run (-1: none yet). Without motion, show the end state.
  const step = reduced ? 3 : STEP_AT.filter((t) => elapsed >= t).length - 1;
  const end = start + WIN_LEN;
  const nSpikes = rec ? countEvents(rec.spikeTimes, start, end) : 0;
  const nHand = rec
    ? countSamples(rec.handRate, rec.handVel[0].length, start, end)
    : 0;
  const read = FIELDS.filter((f) => f.readAt !== undefined && step >= f.readAt);

  const code = `data = Data.load("recording.h5")
window = data.slice(${start.toFixed(1)}, ${end.toFixed(1)})
spikes = window.spikes.timestamps
vel = window.hand.vel`;

  const effects = [
    "Opens the file. No signals are read.",
    "Records the window. Still nothing is read.",
    `Reads ${nSpikes} spike times, only in [${start}, ${end}) s.`,
    `Reads ${nHand} samples of hand velocity, only in [${start}, ${end}) s.`,
  ];

  const memory = [
    {
      key: "spikes",
      shape: `(${nSpikes},)`,
      src: "spikes.timestamps",
      type: "irregular" as TypeKey,
      at: 2,
    },
    {
      key: "vel",
      shape: `(${nHand}, 2)`,
      src: "hand.vel",
      type: "regular" as TypeKey,
      at: 3,
    },
  ];

  const status =
    step < 0
      ? "on disk"
      : read.length === 0
        ? "opened lazily, nothing read yet"
        : `opened lazily, ${read.length} of ${FIELDS.length} fields read`;

  const winX = (d: Box) => d.x + (start / DURATION) * d.w;
  const winW = (d: Box) => (WIN_LEN / DURATION) * d.w;
  const win = (() => {
    if (!L) return { x: 0, w: 0, spans: [] as [number, number][] };
    const d0 = L.lanes[0].data;
    const last = L.lanes[L.lanes.length - 1].lane;
    const top = L.lanes[0].lane.y - 3;
    const bottom = last.y + last.h + 3;
    // On phones the labels sit between lanes: one span per lane keeps
    // them clear.
    const spans: [number, number][] = L.wide
      ? [[top, bottom]]
      : L.lanes.map(({ lane }) => [lane.y - 3, lane.y + lane.h + 3]);
    return { x: winX(d0) - 2, w: winW(d0) + 4, spans };
  })();

  return (
    <Slide id="lazy">
      <div
        ref={nearRef}
        className="grid grid-cols-1 gap-x-14 gap-y-10 md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] md:items-center"
      >
        <div>
          <Eyebrow>Lazy loading</Eyebrow>
          <Title>Only what you touch is read from disk.</Title>
          <Lead className="mt-4">
            Opening a recording loads no signals. Data is read from the file
            when your code asks for a field, and only for the window you asked
            for. You can train on datasets far bigger than your memory.
          </Lead>
          <div ref={viewRef}>
            <Code
              className="mt-6"
              code={code}
              activeLine={step >= 0 ? step : null}
              dimFrom={step + 1}
            />
            <p className="mt-3 flex min-h-6 items-baseline gap-2.5 text-[14px] text-body">
              <span className="font-mono text-[12px] text-faint">
                {step >= 0 ? `line ${step + 1}` : ""}
              </span>
              <span key={`${start}-${step}`} className="animate-fade-in">
                {step >= 0 ? effects[step] : ""}
              </span>
            </p>
          </div>
          <More href={LINKS.ioGuide} className="mt-4">
            Read about saving and loading data
          </More>
        </div>

        {/* the file on disk, and what is in memory */}
        <div className="rounded-[12px] border-2 border-ink bg-[#f8f8f8] px-3 pt-3 pb-3.5 md:order-first tall:px-3.5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 px-1">
            <span className="font-mono text-[19px] font-bold text-ink tall:text-[21px]">
              recording.h5
            </span>
            <span className="text-[13px] text-mute">{status}</span>
          </div>

          <div ref={sizeRef} className="relative mt-3">
            {L && rec && (
              <svg
                width={L.width}
                height={L.height}
                viewBox={`0 0 ${L.width} ${L.height}`}
                aria-hidden
                className="block"
              >
                <FileLanes L={L} rec={rec} />
                {/* the recorded window's tint, under the data that is read */}
                {win.spans.map(([y0, y1]) => (
                  <rect
                    key={y0}
                    x={win.x}
                    y={y0}
                    width={win.w}
                    height={y1 - y0}
                    fill={WINDOW_TINT}
                    fillOpacity={0.22}
                    style={{
                      mixBlendMode: "multiply",
                      opacity: step >= 1 ? 1 : 0,
                      transition: "opacity 400ms",
                    }}
                  />
                ))}
                {FIELDS.map((f, i) => {
                  const at = f.readAt;
                  // How far the read of this field has got through the window.
                  const p =
                    at === undefined || step < at
                      ? 0
                      : reduced
                        ? 1
                        : Math.min(1, (elapsed - STEP_AT[at]) / READ_MS);
                  const { lane, data } = L.lanes[i];
                  const x = winX(data);
                  const w = winW(data);
                  const label = p > 0 ? (p < 1 ? "reading…" : "read") : "";
                  return (
                    <g key={f.key}>
                      {p > 0 && (
                        <rect
                          x={lane.x + 0.75}
                          y={lane.y + 0.75}
                          width={lane.w - 1.5}
                          height={lane.h - 1.5}
                          rx={6}
                          fill="none"
                          stroke={INK}
                          strokeWidth={1.5}
                        />
                      )}
                      <clipPath id={`lazy-read-${i}`}>
                        <rect x={x} y={lane.y} width={w * p} height={lane.h} />
                      </clipPath>
                      <g clipPath={`url(#lazy-read-${i})`}>
                        <rect
                          x={x}
                          y={lane.y + 1.5}
                          width={w}
                          height={lane.h - 3}
                          fill={TYPES[f.type].fill}
                        />
                        <rect
                          x={x + 0.5}
                          y={lane.y + 2}
                          width={w - 1}
                          height={lane.h - 4}
                          fill="none"
                          stroke={TYPES[f.type].ink}
                          strokeWidth={1}
                        />
                        {fieldData(
                          f,
                          rec,
                          0,
                          DURATION,
                          data,
                          INKS[f.kind][0],
                          INKS[f.kind][1],
                          "ink",
                        )}
                      </g>
                      {p > 0 && p < 1 && (
                        <rect
                          x={x + w * p - 0.75}
                          y={lane.y + 3}
                          width={1.5}
                          height={lane.h - 6}
                          fill={INK}
                        />
                      )}
                      <text
                        x={L.wide ? lane.x + 12 : lane.x + 2}
                        y={
                          L.wide
                            ? lane.y + lane.h / 2 + (label ? -2 : 4)
                            : lane.y - 6
                        }
                        fontFamily={MONO}
                        fontSize={12}
                        fontWeight={p > 0 ? 700 : 500}
                        fill={p > 0 ? INK : FAINT}
                        style={{ transition: "fill 300ms" }}
                      >
                        {f.key}
                        {!L.wide && label && (
                          <tspan
                            dx={8}
                            fontWeight={400}
                            fill={TYPES[f.type].ink}
                          >
                            {label}
                          </tspan>
                        )}
                      </text>
                      {L.wide && label && (
                        <text
                          x={lane.x + 12}
                          y={lane.y + lane.h / 2 + 11}
                          fontFamily={MONO}
                          fontSize={11}
                          fill={TYPES[f.type].ink}
                        >
                          {label}
                        </text>
                      )}
                    </g>
                  );
                })}

                {/* the window's outline, on top of everything */}
                {win.spans.map(([y0, y1]) => (
                  <rect
                    key={y0}
                    x={win.x}
                    y={y0}
                    width={win.w}
                    height={y1 - y0}
                    fill="none"
                    stroke={INK}
                    strokeWidth={1.5}
                    strokeDasharray="4 3"
                    style={{
                      opacity: step >= 1 ? 1 : 0,
                      transition: "opacity 400ms",
                    }}
                  />
                ))}
              </svg>
            )}
            {!L && <div className="h-[230px]" />}
          </div>
          <div className="mt-1.5 flex justify-between pl-[168px] font-mono text-[11px] text-mute tabular-nums max-sm:pl-2.5">
            <span>0</span>
            <span>{DURATION / 2}</span>
            <span className="pr-3">{DURATION} s</span>
          </div>

          {/* memory */}
          <div className="mt-3 rounded-[8px] border-[1.5px] border-ink bg-white px-3 py-2.5 font-mono text-[11px] sm:text-[12px] tall:mt-4 tall:text-[12.5px]">
            <div className="flex flex-wrap justify-between gap-x-6 text-mute">
              <span className="font-bold text-ink">in memory</span>
              <span className="tabular-nums">
                read from disk:{" "}
                <span className="whitespace-nowrap">
                  <span className="font-semibold text-ink">{read.length}</span>{" "}
                  of {FIELDS.length} fields,
                </span>{" "}
                <span className="whitespace-nowrap">
                  <span className="font-semibold text-ink">
                    {read.length ? WIN_LEN : 0} s
                  </span>{" "}
                  of {DURATION} s
                </span>
              </span>
            </div>
            <div className="mt-1.5 grid grid-cols-[auto_auto_minmax(0,1fr)] gap-x-6 gap-y-0.5">
              {memory.map((m) => {
                const has =
                  step >= m.at &&
                  (reduced || elapsed - STEP_AT[m.at] >= READ_MS);
                return (
                  <div key={m.key} className="contents">
                    <span
                      className={has ? "font-semibold" : ""}
                      style={{ color: has ? TYPES[m.type].ink : FAINT }}
                    >
                      {m.key}
                    </span>
                    <span
                      className={`tabular-nums ${has ? "text-ink" : "text-faint"}`}
                    >
                      {has ? m.shape : "not loaded"}
                    </span>
                    <span className="truncate text-mute">
                      {has ? `${m.src}[${start}:${end}]` : ""}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </Slide>
  );
}

export default LazyDemo;
