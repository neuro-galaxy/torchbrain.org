// The first screen's only visual: a slim, unlabeled strip of one recording
// (spike ticks, a trace, trial blocks) in the figures' style, with one dashed
// window drifting slowly along it.

import { memo, useMemo, useRef, useState } from "react";
import {
  INK,
  TRACE,
  TRACE_2,
  TRIAL_FILL,
  TRIAL_LINE,
  TYPES,
  WINDOW_TINT,
  WINDOW_TINT_ALPHA,
} from "../lib/colors";
import {
  useAnimationFrame,
  useElementWidth,
  useShortViewport,
  useShouldAnimate,
} from "../lib/hooks";
import { makeReachRecording, type ReachRecording } from "../lib/synth";
import { crisp, spikeTicks, tracePath, type Box } from "./draw";

const DURATION = 30;
const UNITS = 14;
const WIN = 1.6; // seconds

interface Geo {
  w: number;
  h: number;
  lanes: { lane: Box; data: Box }[];
}

function geometry(W: number, short: boolean): Geo {
  const phone = W < 640;
  const heights = phone ? [62, 34, 22] : short ? [70, 38, 24] : [84, 44, 26];
  const gap = phone ? 6 : 8;
  let y = 4;
  const lanes = heights.map((h) => {
    const lane = { x: 1, y, w: W - 2, h };
    const data = { x: 12, y: y + 7, w: W - 24, h: h - 14 };
    y += h + gap;
    return { lane, data };
  });
  return { w: W, h: y - gap + 4, lanes };
}

const Lanes = memo(function Lanes({
  g,
  rec,
}: {
  g: Geo;
  rec: ReachRecording;
}) {
  const [sp, lfp, tr] = g.lanes;
  const sx = tr.data.w / DURATION;
  return (
    <g>
      {[
        [sp, TYPES.irregular.fill],
        [lfp, TYPES.regular.fill],
        [tr, TYPES.interval.fill],
      ].map(([l, fill], i) => {
        const lane = (l as { lane: Box }).lane;
        return (
          <rect
            key={i}
            x={lane.x + 0.75}
            y={lane.y + 0.75}
            width={lane.w - 1.5}
            height={lane.h - 1.5}
            rx={7}
            fill={fill as string}
            stroke={INK}
            strokeWidth={1.5}
          />
        );
      })}
      <path
        d={spikeTicks(
          rec.spikeTimes,
          rec.spikeUnits,
          0,
          DURATION,
          sp.data,
          UNITS,
          (u) => u,
          0.72,
        )}
        stroke={INK}
        strokeWidth={1}
        shapeRendering="crispEdges"
      />
      <g fill="none" strokeLinejoin="round" strokeWidth={1}>
        {[1, 0].map((ch) => (
          <path
            key={ch}
            stroke={ch ? TRACE_2 : TRACE}
            d={tracePath(
              rec.lfp[ch],
              rec.lfpRate,
              0,
              DURATION,
              lfp.data.x,
              lfp.data.w,
              lfp.data.y + lfp.data.h * (ch ? 0.62 : 0.4),
              lfp.data.h * 0.42,
            )}
          />
        ))}
      </g>
      {rec.trials.map((iv, i) => (
        <rect
          key={i}
          x={tr.data.x + iv.start * sx}
          y={tr.lane.y + 5}
          width={(iv.end - iv.start) * sx}
          height={tr.lane.h - 10}
          rx={2.5}
          fill={TRIAL_FILL}
          stroke={TRIAL_LINE}
          strokeWidth={1.1}
        />
      ))}
    </g>
  );
});

function HeroStrip({ className = "" }: { className?: string }) {
  const [sizeRef, width] = useElementWidth<HTMLDivElement>();
  const [viewRef, animate] = useShouldAnimate<HTMLDivElement>();
  const short = useShortViewport();
  const rec = useMemo(() => makeReachRecording(9, DURATION, UNITS, 2, 250), []);
  const g = useMemo(
    () => (width > 0 ? geometry(width, short) : null),
    [width, short],
  );

  // The window drifts to the right and back, very slowly.
  const tau = useRef(0);
  const [s, setS] = useState(0.38);
  useAnimationFrame((dt) => {
    tau.current += dt;
    const p = 0.5 - 0.5 * Math.cos(0.11 * tau.current + Math.acos(1 - 2 * 0.38));
    setS(0.06 + 0.86 * p);
  }, animate);

  let win = null;
  if (g) {
    const d = g.lanes[0].data;
    const ww = (WIN / DURATION) * d.w;
    const x = crisp(d.x + s * (d.w - ww));
    const top = g.lanes[0].lane.y - 3;
    const bottom = g.lanes[2].lane.y + g.lanes[2].lane.h + 3;
    win = (
      <g>
        <rect
          x={x}
          y={top}
          width={ww}
          height={bottom - top}
          fill={WINDOW_TINT}
          fillOpacity={WINDOW_TINT_ALPHA}
          style={{ mixBlendMode: "multiply" }}
        />
        <rect
          x={x}
          y={top + 0.5}
          width={ww}
          height={bottom - top - 1}
          fill="none"
          stroke={INK}
          strokeWidth={1.5}
          strokeDasharray="4 3"
        />
      </g>
    );
  }

  return (
    <div ref={viewRef} className={className}>
      <div ref={sizeRef} style={{ height: g?.h ?? 170 }}>
        {g && (
          <svg
            width={g.w}
            height={g.h}
            viewBox={`0 0 ${g.w} ${g.h}`}
            aria-hidden
            className="block overflow-visible"
          >
            <Lanes g={g} rec={rec} />
            {win}
          </svg>
        )}
      </div>
    </div>
  );
}

export default HeroStrip;
