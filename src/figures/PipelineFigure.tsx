// Figure 4: the paper's data-loading figure, alive. A sampler emits indices,
// the Dataset lazily reads each window from HDF5 and transforms it, `collate`
// pads the variable-length results into a batch, and the batch goes to the
// model. Wide and narrow (phone) layouts share one timeline.

import { useMemo, useRef, useState, type ReactNode } from "react";
import { INK, MUTE, TYPES, WINDOW_TINT } from "../lib/colors";
import {
  useAnimationFrame,
  useElementWidth,
  useShouldAnimate,
} from "../lib/hooks";
import { hash2 } from "../lib/random";
import { MONO, SANS, clamp, ease } from "./draw";

type Pt = [number, number];

const GRAY_FILL = "#efefef";
const GRAY_LINE = "#9aa0a8";
const GRAY_TEXT = "#6b7179";
const SHEET_FILL = "#f4f5f6";
const SHEET_LINE = "#c9cdd3";
const INNER_FILL = "#eef4fb";
const PAD_LINE = "#b9bec6";

const CELL = 11; // one element of a variable-length tensor
const GAP = 2;
const ROW_H = 11;
const ROW_GAP = 3;
const BATCH = 4;

/* -------------------------------------------------------------------------- */
/* Timeline                                                                   */
/* -------------------------------------------------------------------------- */

const LOOP = 7.2;
const SAMPLE_EVERY = 1.1;
const T_INDEX = [0, 0.5];
const T_READ = [0.5, 0.85];
const T_LAZY = [0.85, 1.05];
const T_TENSOR = [1.15, 1.65];
const T_PAD = [5.45, 5.75];
const T_OUT = [6.05, 6.65];

function phase(t: number, [a, b]: number[]): number | null {
  if (t < a || t > b) return null;
  return (t - a) / (b - a);
}

/** Point at fraction u along a polyline. */
function along(pts: Pt[], u: number): Pt {
  const lens = pts
    .slice(1)
    .map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]));
  const total = lens.reduce((a, b) => a + b, 0);
  let d = clamp(u, 0, 1) * total;
  for (let i = 0; i < lens.length; i++) {
    if (d <= lens[i] || i === lens.length - 1) {
      const f = lens[i] ? d / lens[i] : 0;
      return [
        pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f,
        pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f,
      ];
    }
    d -= lens[i];
  }
  return pts[pts.length - 1];
}

/* -------------------------------------------------------------------------- */
/* Layouts                                                                    */
/* -------------------------------------------------------------------------- */

interface Design {
  w: number;
  h: number;
  vertical: boolean;
  paths: { index: Pt[]; read: Pt[]; lazy: Pt[]; tensor: Pt[]; out: Pt[] };
  stack: Pt; // top-left of the batch rows inside collate
  readLine: string; // the dotted HDF5 line, highlighted while reading
  boxes: { lazy: Box; collate: Box; model: Box };
  Static: () => ReactNode;
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

function Rect({
  b,
  fill,
  stroke = INK,
  sw = 2,
  dash,
  rx = 7,
}: {
  b: Box;
  fill: string;
  stroke?: string;
  sw?: number;
  dash?: string;
  rx?: number;
}) {
  return (
    <rect
      x={b.x}
      y={b.y}
      width={b.w}
      height={b.h}
      rx={rx}
      fill={fill}
      stroke={stroke}
      strokeWidth={sw}
      strokeDasharray={dash}
    />
  );
}

function Arrow({
  from,
  to,
  color = INK,
  sw = 1.8,
  head = true,
}: {
  from: Pt;
  to: Pt;
  color?: string;
  sw?: number;
  head?: boolean;
}) {
  const [x0, y0] = from;
  const [x1, y1] = to;
  const a = Math.atan2(y1 - y0, x1 - x0);
  const hx = x1 - Math.cos(a) * 9;
  const hy = y1 - Math.sin(a) * 9;
  const px = -Math.sin(a) * 4.5;
  const py = Math.cos(a) * 4.5;
  return (
    <g>
      <path
        d={`M${x0} ${y0}L${head ? hx : x1} ${head ? hy : y1}`}
        stroke={color}
        strokeWidth={sw}
        fill="none"
      />
      {head && (
        <path
          d={`M${x1} ${y1}L${hx + px} ${hy + py}L${hx - px} ${hy - py}Z`}
          fill={color}
        />
      )}
    </g>
  );
}

function T({
  x,
  y,
  children,
  size = 12,
  mono = false,
  bold = false,
  fill = INK,
  anchor = "middle",
  italic = false,
}: {
  x: number;
  y: number;
  children: ReactNode;
  size?: number;
  mono?: boolean;
  bold?: boolean;
  fill?: string;
  anchor?: "start" | "middle" | "end";
  italic?: boolean;
}) {
  return (
    <text
      x={x}
      y={y}
      fontFamily={mono ? MONO : SANS}
      fontSize={size}
      fontWeight={bold ? 700 : 400}
      fill={fill}
      textAnchor={anchor}
      fontStyle={italic ? "italic" : undefined}
    >
      {children}
    </text>
  );
}

function Cylinder({
  cx,
  y,
  w,
  h,
}: {
  cx: number;
  y: number;
  w: number;
  h: number;
}) {
  const rx = w / 2;
  const ry = 6;
  return (
    <g>
      <path
        d={`M${cx - rx} ${y}v${h}a${rx} ${ry} 0 0 0 ${w} 0v${-h}`}
        fill="#fff"
        stroke={INK}
        strokeWidth={1.8}
      />
      <ellipse
        cx={cx}
        cy={y}
        rx={rx}
        ry={ry}
        fill="#fff"
        stroke={INK}
        strokeWidth={1.8}
      />
      <T x={cx} y={y + h / 2 + 9} mono bold size={13}>
        HDF5
      </T>
    </g>
  );
}

function Legend({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={16}
        height={12}
        rx={2.5}
        fill={TYPES.irregular.fill}
        stroke={INK}
        strokeWidth={1}
      />
      <rect
        x={x + 4}
        y={y + 3}
        width={16}
        height={12}
        rx={2.5}
        fill={TYPES.regular.fill}
        stroke={INK}
        strokeWidth={1}
      />
      <rect
        x={x + 8}
        y={y + 6}
        width={16}
        height={12}
        rx={2.5}
        fill={TYPES.interval.fill}
        stroke={INK}
        strokeWidth={1}
      />
      <T x={x + 34} y={y + 15} mono size={12} anchor="start">
        torch_brain
      </T>
      <rect
        x={x + 4}
        y={y + 30}
        width={16}
        height={12}
        rx={2.5}
        fill={GRAY_FILL}
        stroke={GRAY_LINE}
        strokeWidth={1}
      />
      <T x={x + 34} y={y + 41} mono size={12} anchor="start" fill={GRAY_TEXT}>
        PyTorch
      </T>
    </g>
  );
}

const WIDE_BOXES = {
  sampler: { x: 10, y: 86, w: 110, h: 50 },
  pill: { x: 140, y: 99, w: 92, h: 24 },
  lazy: { x: 288, y: 76, w: 124, h: 70 },
  transforms: { x: 456, y: 76, w: 132, h: 70 },
  collate: { x: 728, y: 49, w: 152, h: 124 },
  model: { x: 1010, y: 87, w: 116, h: 48 },
  dataset: { x: 270, y: 32, w: 336, h: 140 },
};

const NARROW_BOXES = {
  sampler: { x: 170, y: 28, w: 120, h: 44 },
  pill: { x: 184, y: 98, w: 92, h: 24 },
  lazy: { x: 150, y: 210, w: 160, h: 50 },
  transforms: { x: 150, y: 284, w: 160, h: 52 },
  collate: { x: 130, y: 424, w: 200, h: 124 },
  model: { x: 170, y: 624, w: 120, h: 44 },
  dataset: { x: 130, y: 154, w: 200, h: 200 },
};

const WIDE: Design = (() => {
  const Y = 111;
  const { dataset, lazy, transforms, collate, model, pill } = WIDE_BOXES;
  const slicePill = { x: 270, y: 200, w: 160, h: 24 };
  const cyl = { cx: 350, y: 246, w: 76, h: 40 };
  const readLine = `M350 146V200M350 224V${cyl.y - 6}`;
  return {
    w: 1136,
    h: 338,
    vertical: false,
    paths: {
      index: [
        [122, Y],
        [292, Y],
      ],
      read: [
        [350, cyl.y - 4],
        [350, 146],
      ],
      lazy: [
        [406, Y],
        [462, Y],
      ],
      tensor: [
        [590, Y],
        [728, Y],
      ],
      out: [
        [880, Y],
        [1016, Y],
      ],
    },
    stack: [collate.x + 18, collate.y + 58],
    readLine,
    boxes: { lazy, collate, model },
    Static: () => (
      <g>
        <T x={10} y={34} italic fill={MUTE} anchor="start">
          e.g.
        </T>
        <T x={10} y={52} mono size={11.5} fill={MUTE} anchor="start">
          torch_brain.samplers.
        </T>
        <T x={10} y={68} mono size={11.5} fill={MUTE} anchor="start">
          RandomFixedWindowSampler
        </T>
        <Arrow from={[120, Y]} to={[lazy.x, Y]} />
        <T x={pill.x + pill.w / 2} y={98} mono size={12}>
          DatasetIndex
        </T>
        <T x={pill.x + pill.w / 2} y={134} mono size={11} fill={MUTE}>
          (recording_id,
        </T>
        <T x={pill.x + pill.w / 2} y={149} mono size={11} fill={MUTE}>
          start, end)
        </T>

        {/* the Dataset, with worker copies behind it */}
        <Rect
          b={{ ...dataset, x: dataset.x + 20, y: dataset.y + 20 }}
          fill={SHEET_FILL}
          stroke={SHEET_LINE}
          sw={1.2}
        />
        <Rect
          b={{ ...dataset, x: dataset.x + 10, y: dataset.y + 10 }}
          fill={SHEET_FILL}
          stroke={SHEET_LINE}
          sw={1.2}
        />
        <Arrow
          from={[616, Y + 10]}
          to={[collate.x, Y + 10]}
          color="#b5bac2"
          sw={1.5}
        />
        <Arrow
          from={[626, Y + 20]}
          to={[collate.x, Y + 20]}
          color="#d3d6db"
          sw={1.5}
        />
        <path d="M614 22l24 24" stroke={INK} strokeWidth={1.3} />
        <path d="M614 22l7 1.5-5.5 5.5zM638 46l-7-1.5 5.5-5.5z" fill={INK} />
        <T x={646} y={30} anchor="start" size={12.5}>
          batch
        </T>
        <Rect b={dataset} fill={TYPES.regular.fill} />
        <T
          x={dataset.x + 16}
          y={dataset.y + 26}
          mono
          bold
          size={16}
          anchor="start"
        >
          torch_brain.datasets.Dataset
        </T>
        <Arrow from={[lazy.x + lazy.w, Y]} to={[transforms.x, Y]} />
        <Arrow from={[transforms.x + transforms.w, Y]} to={[collate.x, Y]} />
        <T x={667} y={78} size={12.5}>
          Variable length
        </T>
        <T x={667} y={94} size={12.5}>
          tensors
        </T>
        <Arrow from={[collate.x + collate.w, Y]} to={[model.x, Y]} />
        <T x={945} y={60} size={12}>
          Batched tensors
        </T>
        <T x={945} y={76} size={12}>
          (padded or chained)
        </T>

        {/* HDF5 branch */}
        <rect
          x={slicePill.x}
          y={slicePill.y}
          width={slicePill.w}
          height={slicePill.h}
          rx={12}
          fill="#fff"
          stroke={INK}
          strokeWidth={1.2}
        />
        <T x={350} y={216} mono size={11}>
          data.slice(start, end)
        </T>
        <Cylinder {...cyl} />
        <T x={302} y={240} italic size={12} fill={MUTE} anchor="end">
          one file per recording;
        </T>
        <T x={302} y={256} italic size={12} fill={MUTE} anchor="end">
          reads only the needed
        </T>
        <T x={302} y={272} italic size={12} fill={MUTE} anchor="end">
          time window and fields
        </T>

        {/* DataLoader bracket */}
        <path
          d={`M10 296v8H${collate.x + collate.w}v-8M${(10 + collate.x + collate.w) / 2} 304v6`}
          stroke={GRAY_LINE}
          strokeWidth={1.5}
          fill="none"
        />
        <T
          x={(10 + collate.x + collate.w) / 2}
          y={328}
          mono
          size={12}
          fill={GRAY_TEXT}
        >
          torch.utils.data.DataLoader(dataset, sampler=sampler,
          collate_fn=collate)
        </T>
        <Legend x={1012} y={226} />
      </g>
    ),
  };
})();

const NARROW: Design = (() => {
  const X = 230;
  const B = NARROW_BOXES;
  const slicePill = { x: 16, y: 216, w: 106, h: 38 };
  const cyl = { cx: 69, y: 280, w: 66, h: 38 };
  return {
    w: 350,
    h: 748,
    vertical: true,
    paths: {
      index: [
        [X, 72],
        [X, B.lazy.y + 8],
      ],
      read: [
        [cyl.cx, cyl.y - 4],
        [cyl.cx, 235],
        [B.lazy.x + 6, 235],
      ],
      lazy: [
        [X, B.lazy.y + B.lazy.h - 6],
        [X, B.transforms.y + 6],
      ],
      tensor: [
        [X, B.transforms.y + B.transforms.h - 4],
        [X, B.collate.y + 6],
      ],
      out: [
        [X, B.collate.y + B.collate.h - 4],
        [X, B.model.y + 8],
      ],
    },
    stack: [B.collate.x + 22, B.collate.y + 58],
    readLine: `M${B.lazy.x} 235H${slicePill.x + slicePill.w}M${cyl.cx} ${slicePill.y + slicePill.h}V${cyl.y - 6}`,
    boxes: { lazy: B.lazy, collate: B.collate, model: B.model },
    Static: () => (
      <g>
        <T x={10} y={14} mono size={10.5} fill={MUTE} anchor="start">
          <tspan fontFamily={SANS} fontStyle="italic">
            e.g.{" "}
          </tspan>
          torch_brain.samplers.RandomFixedWindowSampler
        </T>
        <Arrow from={[X, 72]} to={[X, B.lazy.y]} />
        <T x={X + 20} y={114} mono size={11.5} anchor="start">
          DatasetIndex
        </T>
        <T x={176} y={106} mono size={10.5} fill={MUTE} anchor="end">
          (recording_id,
        </T>
        <T x={176} y={120} mono size={10.5} fill={MUTE} anchor="end">
          start, end)
        </T>
        <Rect
          b={{ ...B.dataset, x: B.dataset.x + 14, y: B.dataset.y + 14 }}
          fill={SHEET_FILL}
          stroke={SHEET_LINE}
          sw={1.2}
        />
        <Rect
          b={{ ...B.dataset, x: B.dataset.x + 7, y: B.dataset.y + 7 }}
          fill={SHEET_FILL}
          stroke={SHEET_LINE}
          sw={1.2}
        />
        <Arrow
          from={[X + 9, B.dataset.y + B.dataset.h + 8]}
          to={[X + 9, B.collate.y]}
          color="#b5bac2"
          sw={1.5}
        />
        <Arrow
          from={[X + 18, B.dataset.y + B.dataset.h + 15]}
          to={[X + 18, B.collate.y]}
          color="#d3d6db"
          sw={1.5}
        />
        <Rect b={B.dataset} fill={TYPES.regular.fill} />
        <T
          x={B.dataset.x + 14}
          y={B.dataset.y + 22}
          mono
          size={11.5}
          anchor="start"
        >
          torch_brain.datasets.
        </T>
        <T
          x={B.dataset.x + 14}
          y={B.dataset.y + 41}
          mono
          bold
          size={15}
          anchor="start"
        >
          Dataset
        </T>
        <Arrow from={[X, B.lazy.y + B.lazy.h]} to={[X, B.transforms.y]} />
        <Arrow
          from={[X, B.transforms.y + B.transforms.h]}
          to={[X, B.collate.y]}
        />
        <T x={X - 36} y={388} size={12} anchor="end">
          Variable length
        </T>
        <T x={X - 36} y={403} size={12} anchor="end">
          tensors
        </T>
        <Arrow from={[X, B.collate.y + B.collate.h]} to={[X, B.model.y]} />
        <T x={X - 36} y={584} size={12} anchor="end">
          Batched tensors
        </T>
        <T x={X - 36} y={599} size={12} anchor="end">
          (padded or chained)
        </T>

        <rect
          x={slicePill.x}
          y={slicePill.y}
          width={slicePill.w}
          height={slicePill.h}
          rx={10}
          fill="#fff"
          stroke={INK}
          strokeWidth={1.2}
        />
        <T
          x={slicePill.x + slicePill.w / 2}
          y={slicePill.y + 16}
          mono
          size={10.5}
        >
          data.slice(
        </T>
        <T
          x={slicePill.x + slicePill.w / 2}
          y={slicePill.y + 30}
          mono
          size={10.5}
        >
          start, end)
        </T>
        <Cylinder {...cyl} />
        <T x={cyl.cx + 4} y={340} italic size={10.5} fill={MUTE}>
          one file per recording;
        </T>
        <T x={cyl.cx + 4} y={354} italic size={10.5} fill={MUTE}>
          reads only the needed
        </T>
        <T x={cyl.cx + 4} y={368} italic size={10.5} fill={MUTE}>
          time window and fields
        </T>

        <path
          d={`M8 28h-5V${B.collate.y + B.collate.h}h5`}
          stroke={GRAY_LINE}
          strokeWidth={1.5}
          fill="none"
        />
        <path
          d={`M3 ${B.collate.y + B.collate.h}V668`}
          stroke={GRAY_LINE}
          strokeWidth={1.5}
          strokeDasharray="2 3"
          fill="none"
        />
        <T x={10} y={708} mono size={10.5} fill={GRAY_TEXT} anchor="start">
          torch.utils.data.DataLoader(dataset,
        </T>
        <T x={10} y={723} mono size={10.5} fill={GRAY_TEXT} anchor="start">
          {"    sampler=sampler, collate_fn=collate)"}
        </T>
        <T x={X} y={686} mono size={10.5} fill={GRAY_TEXT}>
          any torch.nn.Module
        </T>
        <Legend x={16} y={618} />
      </g>
    ),
  };
})();

/** The boxes tokens pass under (drawn after the tokens). */
function Boxes({
  B,
  vertical,
  reading,
  loaded,
  batchIn,
}: {
  B: typeof WIDE_BOXES;
  vertical: boolean;
  reading: boolean;
  loaded: number;
  batchIn: number;
}) {
  return (
    <g>
      <Rect b={B.sampler} fill={TYPES.irregular.fill} />
      <T
        x={B.sampler.x + B.sampler.w / 2}
        y={B.sampler.y + B.sampler.h / 2 + 7}
        mono
        bold
        size={vertical ? 17 : 19}
      >
        Sampler
      </T>
      <Rect b={B.lazy} fill={INNER_FILL} sw={reading ? 2.2 : 1.5} rx={6} />
      {/* a hint of what was loaded */}
      <rect
        x={B.lazy.x + 1.5}
        y={B.lazy.y + 1.5}
        width={B.lazy.w - 3}
        height={B.lazy.h - 3}
        rx={5}
        fill={WINDOW_TINT}
        style={{ opacity: loaded * 0.25, mixBlendMode: "multiply" }}
      />
      {vertical ? (
        <T
          x={B.lazy.x + B.lazy.w / 2}
          y={B.lazy.y + B.lazy.h / 2 + 5}
          size={13.5}
        >
          Lazy-load time slice
        </T>
      ) : (
        <>
          <T x={B.lazy.x + B.lazy.w / 2} y={B.lazy.y + 31} size={14.5}>
            Lazy-load
          </T>
          <T x={B.lazy.x + B.lazy.w / 2} y={B.lazy.y + 50} size={14.5}>
            time slice
          </T>
        </>
      )}
      <Rect b={B.transforms} fill={INNER_FILL} sw={1.5} dash="5 4" rx={6} />
      <T
        x={B.transforms.x + B.transforms.w / 2}
        y={B.transforms.y + (vertical ? 22 : 31)}
        size={vertical ? 13.5 : 14.5}
      >
        User-defined
      </T>
      <T
        x={B.transforms.x + B.transforms.w / 2}
        y={B.transforms.y + (vertical ? 40 : 50)}
        size={vertical ? 13.5 : 14.5}
      >
        Transforms
      </T>
      <Rect b={B.collate} fill={TYPES.interval.fill} />
      <T x={B.collate.x + B.collate.w / 2} y={B.collate.y + 22} mono size={11}>
        torch_brain.batching.
      </T>
      <T
        x={B.collate.x + B.collate.w / 2}
        y={B.collate.y + 44}
        mono
        bold
        size={vertical ? 17 : 19}
      >
        collate
      </T>
      <Rect b={B.model} fill={GRAY_FILL} stroke={GRAY_LINE} />
      <rect
        x={B.model.x + 1}
        y={B.model.y + 1}
        width={B.model.w - 2}
        height={B.model.h - 2}
        rx={6}
        fill={TYPES.irregular.fill}
        style={{ opacity: batchIn * 0.55 }}
      />
      <T
        x={B.model.x + B.model.w / 2}
        y={B.model.y + B.model.h / 2 + 6}
        mono
        bold
        size={vertical ? 16 : 18}
        fill={GRAY_TEXT}
      >
        Model
      </T>
      {!vertical && (
        <T
          x={B.model.x + B.model.w / 2}
          y={B.model.y + B.model.h + 22}
          mono
          size={11}
          fill={GRAY_TEXT}
        >
          any torch.nn.Module
        </T>
      )}
    </g>
  );
}

/** A variable-length tensor: a row of `n` cells. */
function TensorRow({
  x,
  y,
  n,
  max = n,
  padOpacity = 0,
}: {
  x: number;
  y: number;
  n: number;
  max?: number;
  padOpacity?: number;
}) {
  return (
    <g>
      {Array.from({ length: max }, (_, i) => {
        const pad = i >= n;
        return (
          <rect
            key={i}
            x={x + i * (CELL + GAP) + 0.5}
            y={y + 0.5}
            width={CELL - 1}
            height={ROW_H - 1}
            fill={pad ? "url(#f4-hatch)" : TYPES.irregular.fill}
            stroke={pad ? PAD_LINE : INK}
            strokeWidth={pad ? 0.9 : 1.1}
            style={pad ? { opacity: padOpacity } : undefined}
          />
        );
      })}
    </g>
  );
}

function rowWidth(n: number) {
  return n * (CELL + GAP) - GAP;
}

function WindowGlyph({ x, y }: { x: number; y: number }) {
  return (
    <rect
      x={x - 13}
      y={y - 8}
      width={26}
      height={16}
      rx={2}
      fill={WINDOW_TINT}
      stroke={INK}
      strokeWidth={1.4}
      strokeDasharray="3.5 2.5"
    />
  );
}

function PipelineFigure() {
  const [sizeRef, width] = useElementWidth<HTMLDivElement>();
  const [viewRef, animate, reduced] = useShouldAnimate<HTMLDivElement>({
    threshold: 0.2,
  });
  const time = useRef(4.2);
  const [t, setT] = useState(4.2);
  useAnimationFrame((dt) => {
    time.current += dt;
    setT(time.current);
  }, animate);

  const wide = width >= 900;
  const D = wide ? WIDE : NARROW;
  const B = wide ? WIDE_BOXES : NARROW_BOXES;

  const loop = Math.floor(t / LOOP);
  const lt = reduced ? 5.9 : t - loop * LOOP;
  const lengths = useMemo(
    () =>
      Array.from(
        { length: BATCH },
        (_, j) => 3 + Math.floor(hash2(loop + 1, j + 7) * 5),
      ),
    [loop],
  );
  const maxLen = Math.max(...lengths);

  // Per-sample events.
  const tokens: ReactNode[] = [];
  let reading = false;
  let loaded = 0;
  const arrived: number[] = [];
  for (let j = 0; j < BATCH; j++) {
    const st = lt - 0.2 - j * SAMPLE_EVERY;
    const pIndex = phase(st, T_INDEX);
    if (pIndex !== null) {
      const [x, y] = along(D.paths.index, ease(pIndex));
      tokens.push(<WindowGlyph key={`i${j}`} x={x} y={y} />);
    }
    const pRead = phase(st, T_READ);
    if (pRead !== null) {
      reading = true;
      const [x, y] = along(D.paths.read, ease(pRead));
      tokens.push(<WindowGlyph key={`r${j}`} x={x} y={y} />);
    }
    if (st >= T_READ[0] && st <= T_LAZY[1] + 0.2)
      loaded = Math.max(loaded, 1 - Math.abs(st - T_LAZY[0]) / 0.5);
    const pLazy = phase(st, T_LAZY);
    if (pLazy !== null) {
      const [x, y] = along(D.paths.lazy, ease(pLazy));
      tokens.push(<WindowGlyph key={`l${j}`} x={x} y={y} />);
    }
    const pT = phase(st, T_TENSOR);
    if (pT !== null) {
      const [x, y] = along(D.paths.tensor, ease(pT));
      const w = rowWidth(lengths[j]);
      // Horizontal: the row trails its leading edge. Vertical: centered.
      const rx = D.vertical ? x - w / 2 : x - w;
      tokens.push(
        <TensorRow key={`t${j}`} x={rx} y={y - ROW_H / 2} n={lengths[j]} />,
      );
    }
    if (st > T_TENSOR[1]) arrived.push(j);
  }

  const padP = reduced ? 1 : (phase(lt, T_PAD) ?? (lt > T_PAD[1] ? 1 : 0));
  const outP = reduced ? null : phase(lt, T_OUT);
  const gone = !reduced && lt > T_OUT[0];
  const stackH = BATCH * (ROW_H + ROW_GAP) - ROW_GAP;
  const batchIn =
    !reduced && lt > T_OUT[1] - 0.15
      ? Math.max(0, 1 - (lt - T_OUT[1] + 0.15) / 0.5)
      : 0;

  if (outP !== null) {
    const [x, y] = along(D.paths.out, ease(outP));
    const w = rowWidth(maxLen);
    const bx = D.vertical ? x - w / 2 : x - w;
    const by = D.vertical ? y - stackH : y - stackH / 2;
    tokens.push(
      <g key="out">
        {lengths.map((n, j) => (
          <TensorRow
            key={j}
            x={bx}
            y={by + j * (ROW_H + ROW_GAP)}
            n={n}
            max={maxLen}
            padOpacity={1}
          />
        ))}
      </g>,
    );
  }

  const [sx, sy] = D.stack;

  return (
    <div ref={viewRef}>
      <div ref={sizeRef} className="w-full">
        {width > 0 && (
          <svg
            viewBox={`0 0 ${D.w} ${D.h}`}
            width={wide ? width : Math.min(width, 460)}
            height={(wide ? width : Math.min(width, 460)) * (D.h / D.w)}
            className="block"
            role="img"
            aria-label="Data loading in TorchBrain. A sampler emits DatasetIndex objects; the Dataset lazily loads each time slice from an HDF5 file with data.slice(start, end) and applies user-defined transforms; collate pads the variable-length tensors into a batch; the batch goes to the model. Everything from the sampler to collate runs inside torch.utils.data.DataLoader."
          >
            <defs>
              <pattern
                id="f4-hatch"
                width={4}
                height={4}
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(45)"
              >
                <rect width={4} height={4} fill="#fff" />
                <path d="M0 0V4" stroke="#aab0b8" strokeWidth={1.2} />
              </pattern>
            </defs>
            <D.Static />
            <path
              d={D.readLine}
              stroke={reading ? INK : "#7d838c"}
              strokeWidth={reading ? 1.8 : 1.5}
              strokeDasharray="2 3"
              fill="none"
            />
            {tokens}
            <Boxes
              B={B}
              vertical={D.vertical}
              reading={reading}
              loaded={reduced ? 0 : clamp(loaded, 0, 1)}
              batchIn={batchIn}
            />
            {/* the batch being assembled inside collate */}
            {!gone &&
              (reduced ? [0, 1, 2, 3] : arrived).map((j) => (
                <TensorRow
                  key={`s${j}`}
                  x={sx}
                  y={sy + j * (ROW_H + ROW_GAP)}
                  n={lengths[j]}
                  max={maxLen}
                  padOpacity={padP}
                />
              ))}
          </svg>
        )}
      </div>
    </div>
  );
}

export default PipelineFigure;
