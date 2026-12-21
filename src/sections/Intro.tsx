import { useMemo, type ReactNode } from "react";
import { Eyebrow, Slide } from "../components/Section";
import { tracePath, spikeTicks, type Box } from "../figures/draw";
import { makeSliceRecording, NUM_UNITS } from "../figures/recording";
import {
  TICK,
  TRACE,
  TRACE_2,
  TRIAL_FILL,
  TRIAL_LINE,
  TYPES,
  type TypeKey,
} from "../lib/colors";
import { useElementWidth, useInView } from "../lib/hooks";
import type { ReachRecording } from "../lib/synth";

// The "Why" slide shows the mess: the same recording the next slide puts in
// a `Data` box, but as loose lanes in plain words, each starting and stopping
// on its own. The next slide is the organized version.

/** A phrase marked in its data type's lane color, as in the figures. */
function Mark({ type, children }: { type: TypeKey; children: ReactNode }) {
  return (
    <span
      className="box-decoration-clone rounded-[3px] px-[3px] py-[1px]"
      style={{
        background: TYPES[type].fill,
        boxShadow: `inset 0 -1.5px 0 ${TYPES[type].ink}`,
      }}
    >
      {children}
    </span>
  );
}

interface Loose {
  word: string;
  type: TypeKey;
  h: number;
  from: number; // fraction of the width where this stream starts
  to: number; // ... and ends
}

const STREAMS: Loose[] = [
  { word: "spikes", type: "irregular", h: 66, from: 0, to: 0.84 },
  { word: "signals", type: "regular", h: 54, from: 0.12, to: 1 },
  { word: "behavior", type: "regular", h: 46, from: 0.05, to: 0.93 },
  { word: "trials", type: "interval", h: 28, from: 0.2, to: 0.98 },
];

const SECONDS = 12;
const LABEL = 22;
const GAP = 16;

function streamData(
  i: number,
  rec: ReachRecording,
  t0: number,
  t1: number,
  b: Box,
): ReactNode {
  if (i === 0) {
    return (
      <path
        d={spikeTicks(rec.spikeTimes, rec.spikeUnits, t0, t1, b, NUM_UNITS)}
        stroke={TICK}
        strokeWidth={1}
        shapeRendering="crispEdges"
      />
    );
  }
  if (i === 1 || i === 2) {
    const two = i === 1 ? rec.lfp : rec.handVel;
    const rate = i === 1 ? rec.lfpRate : rec.handRate;
    return (
      <g fill="none" strokeWidth={1.2} strokeLinejoin="round">
        {[1, 0].map((c) => (
          <path
            key={c}
            stroke={c ? TRACE_2 : TRACE}
            d={tracePath(
              two[c],
              rate,
              t0,
              t1,
              b.x,
              b.w,
              i === 1 ? b.y + b.h * (c ? 0.72 : 0.28) : b.y + b.h / 2,
              i === 1 ? b.h / 4.4 : b.h * 0.46,
            )}
          />
        ))}
      </g>
    );
  }
  const sx = b.w / (t1 - t0);
  return rec.trials
    .filter((tr) => tr.start >= t0 && tr.end <= t1)
    .map((tr, k) => (
      <rect
        key={k}
        x={b.x + (tr.start - t0) * sx}
        y={b.y}
        width={(tr.end - tr.start) * sx}
        height={b.h}
        rx={2.5}
        fill={TRIAL_FILL}
        stroke={TRIAL_LINE}
        strokeWidth={1.2}
      />
    ));
}

function LooseRecording() {
  const [nearRef, near] = useInView<HTMLDivElement>({
    once: true,
    rootMargin: "600px",
  });
  const [sizeRef, width] = useElementWidth<HTMLDivElement>();
  const rec = useMemo(() => (near ? makeSliceRecording() : null), [near]);
  const height = STREAMS.reduce((y, s) => y + LABEL + s.h + GAP, 0) - GAP;

  let y = 0;
  return (
    <div ref={nearRef}>
      <div ref={sizeRef} style={{ height }}>
        {rec && width > 0 && (
          <svg
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-label="One recording, unorganized: spikes, two sampled signals, hand movement and trials, each drawn as its own loose strip that starts and stops at a different time."
            className="block"
          >
            {STREAMS.map((s, i) => {
              const top = y + LABEL;
              y = top + s.h + GAP;
              const x0 = s.from * width;
              const x1 = s.to * width;
              const t0 = s.from * SECONDS;
              const t1 = s.to * SECONDS;
              return (
                <g key={s.word}>
                  <text
                    x={x0 + 2}
                    y={top - 7}
                    fontFamily="'JetBrains Mono', ui-monospace, monospace"
                    fontSize={13}
                    fontWeight={700}
                    fill={TYPES[s.type].ink}
                  >
                    {s.word}
                  </text>
                  <rect
                    x={x0}
                    y={top}
                    width={x1 - x0}
                    height={s.h}
                    rx={7}
                    fill={TYPES[s.type].fill}
                  />
                  {streamData(i, rec, t0, t1, {
                    x: x0 + 8,
                    y: top + 6,
                    w: x1 - x0 - 16,
                    h: s.h - 12,
                  })}
                </g>
              );
            })}
          </svg>
        )}
      </div>
    </div>
  );
}

function Intro() {
  return (
    <Slide id="why">
      <div className="grid grid-cols-1 items-center gap-x-14 gap-y-10 md:grid-cols-12">
        <div className="md:col-span-6">
          <Eyebrow>Why TorchBrain</Eyebrow>
          <h2 className="mt-2.5 text-[32px] leading-[1.08] font-semibold tracking-[-0.03em] text-balance text-ink md:text-[38px] tall:text-[44px]">
            Neural data is messy. <br className="hidden md:inline" />
            Training on it shouldn't be.
          </h2>
          <p className="mt-5 text-[15px]/[1.7] text-pretty text-body tall:mt-6 tall:text-[17px]/[1.7]">
            One recording mixes very different things:{" "}
            <Mark type="irregular">spikes</Mark> (the moments individual neurons
            fire),{" "}
            <Mark type="regular">
              signals sampled hundreds or thousands of times a second
            </Mark>
            , <Mark type="regular">what the animal or person was doing</Mark>,
            and <Mark type="interval">labels for each trial</Mark>. Recordings
            run for minutes or hours, and the neurons or channels recorded
            change from one session to the next.{" "}
            <span className="font-medium text-ink">
              TorchBrain turns all of it into training samples for PyTorch.
            </span>
          </p>
        </div>
        <div className="md:col-span-6">
          <LooseRecording />
        </div>
      </div>
    </Slide>
  );
}

export default Intro;
