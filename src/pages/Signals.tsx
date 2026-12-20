// Deterministic illustrations. Coordinates throughout the stack run from 0 to 10 s.
import { memo } from "react";

function noise(i: number) {
  const n = Math.sin(i * 173.37 + 724.73) * 4013.7;
  return n - Math.floor(n);
}

function raster(width: number, lanes: number, height: number) {
  let path = "";
  const step = height / lanes;
  for (let r = 0; r < lanes; r++) {
    for (let i = 0; i < width; i += 2) {
      const phase = (i / width) * Math.PI * 8 + r * 0.2;
      const activity = 1 + Math.sin(phase) * 0.7 + Math.sin(1.66 * phase) * 0.3;
      if (noise(i + r * 1009) < 0.23 * activity)
        path += `M${i} ${(r * step).toFixed(1)}v${(step * 0.72).toFixed(1)}`;
    }
  }
  return path;
}

function curve(n: number, point: (x: number) => [number, number]) {
  return Array.from(
    { length: n + 1 },
    (_, i) =>
      (i ? "L" : "M") +
      point(i / n)
        .map((v) => v.toFixed(2))
        .join(" "),
  ).join("");
}

const spikePath = raster(420, 18, 126);
const hand = [0, 1].map((axis) =>
  curve(250, (t) => {
    const u = 8 * Math.PI * t + axis * 1.8;
    return [
      420 * t,
      63 + 29 * Math.sin(u) + 13 * Math.sin(2.1 * u) + 5 * Math.sin(5 * u),
    ];
  }),
);
const layers = [
  { label: "Spike times", marks: <path d={spikePath} strokeWidth="1.5" /> },
  {
    label: "Hand velocity",
    marks: hand.map((d, i) => (
      <path key={d} d={d} strokeWidth="3" stroke={i ? "#82faff" : "white"} />
    )),
  },
  {
    label: "Trials",
    marks: [14, 115, 188, 295].map((x, i) => (
      <rect
        key={x}
        x={x}
        y={42}
        width={[83, 54, 92, 103][i]}
        height={42}
        fill="#bcdcff"
        fillOpacity=".8"
      />
    )),
  },
];

// Project all three signals with the same time axis. The translucent band and
// the two edge guides travel together, including through the gaps in the stack.
export const Stack = memo(function Stack() {
  return (
    <svg
      className="stack"
      viewBox="0 0 650 550"
      role="img"
      aria-label="A two-second window moves through three aligned layers of a recording, selecting spike times, hand velocity and trials together."
    >
      <defs>
        <pattern id="grid" patternUnits="userSpaceOnUse" width="42" height="21">
          <path
            d="M42 0H0V21"
            fill="none"
            stroke="#bad4ff"
            strokeOpacity=".45"
          />
        </pattern>
        <linearGradient id="sheet" x2="0.9" y2="1">
          <stop stopColor="#3d60fa" stopOpacity=".65" />
          <stop offset="1" stopColor="#1c32a7" stopOpacity=".84" />
        </linearGradient>
      </defs>
      <g transform="translate(24 170)">
        {[0, 420].map((x) => (
          <path
            key={x}
            d={`M${x} ${-x * 0.32}v260 M${x + 164} ${-x * 0.32 + 75.6}v260`}
            stroke="#c6d7ff"
            strokeDasharray="3 5"
            opacity=".55"
          />
        ))}
        {[2, 1, 0].map((i) => (
          <g key={i} transform={`translate(0 ${130 * i})`}>
            <g
              transform="matrix(1 -.32 1.3 .6 0 0)"
              fill="none"
              stroke="#eef6ff"
            >
              <rect width="420" height="126" fill="url(#sheet)" />
              <rect width="420" height="126" fill="url(#grid)" />
              {layers[i].marks}
              <g className="slice">
                <rect
                  width="84"
                  height="126"
                  fill="#e0ff61"
                  fillOpacity=".36"
                  stroke="#e0ff61"
                  strokeWidth="1.6"
                />
              </g>
            </g>
            <path
              d="M0 2v54h30"
              stroke="white"
              strokeOpacity=".58"
              fill="none"
            />
            <text y="76" fill="white">
              {layers[i].label}
            </text>
          </g>
        ))}
        <g transform="matrix(1 -.32 0 1 0 0)" fill="#e0ff61">
          <g className="slice">
            <path
              d="M0 0V-19H84V0"
              stroke="#e0ff61"
              strokeWidth="1.8"
              fill="none"
            />
            <text x="42" y="-29" textAnchor="middle">
              2 s
            </text>
            <g transform="translate(163.8 128.016)">
              <rect
                width="84"
                height="260"
                fillOpacity=".13"
                stroke="#e0ff61"
                strokeWidth="1.6"
              />
              {[0, 130, 260].map((y) => (
                <path
                  key={y}
                  d={`M0 ${y}h84`}
                  stroke="#e0ff61"
                  strokeWidth="4"
                />
              ))}
            </g>
          </g>
          <g transform="translate(163.8 388.016)">
            {Array.from({ length: 51 }, (_, i) => (
              <path
                key={i}
                stroke="#bdccff"
                d={`M${i * 8.4} 3v${i % 5 ? 4 : 9}`}
              />
            ))}
            <text x="0" y="32" fill="#d8e7ff">
              0 s
            </text>
            <text x="420" y="32" textAnchor="end" fill="#d8e7ff">
              10 s
            </text>
          </g>
        </g>
      </g>
    </svg>
  );
});

const reaches = [
  [55, 70],
  [178, 35],
  [293, 88],
  [330, 188],
  [242, 235],
  [78, 219],
];
const trajectories = reaches.flatMap(([x, y], i) =>
  Array.from({ length: 12 }, (_, j) => {
    const a = noise(i * 100 + j) * 1.6 - 0.8;
    const b = noise(j * 10 + i) - 0.5;
    return curve(80, (t) => [
      195 + (x - 195) * t + Math.sin(t * Math.PI) * a * 50 + 13 * b * t,
      139 +
        (y - 139) * t +
        Math.sin(t * Math.PI * 1.5) * b * 43 +
        6 * Math.cos(3 * t) * a * t,
    ]);
  }),
);

export function Reaches() {
  return (
    <svg
      viewBox="0 0 390 276"
      role="img"
      aria-label="Illustration of repeated reaches from a central position to six different targets"
    >
      <path d="M195 0V276M0 139H390" stroke="#bcc4e0" strokeDasharray="3 4" />
      {trajectories.map((d, i) => (
        <path
          key={d}
          d={d}
          stroke={i < 12 ? "#f25324" : "#263dd3"}
          strokeWidth="1.2"
          fill="none"
          opacity={i < 12 ? 0.85 : 0.38}
        />
      ))}
      {reaches.map(([x, y], i) => (
        <circle cx={x} cy={y} key={x} r="7" fill={i ? "#253ad0" : "#f25324"} />
      ))}
      <circle cx="195" cy="139" r="6" fill="#151637" />
    </svg>
  );
}

const signals = [
  {
    name: "Perich",
    type: "Spikes",
    color: "#1534d8",
    path: raster(400, 9, 72),
  },
  {
    name: "Allen",
    type: "Calcium",
    color: "#007e67",
    path: [0, 1, 2]
      .map((i) =>
        curve(400, (t) => {
          const d = (t * (4 + i) + i * 0.6) % 1;
          return [
            400 * t,
            21 +
              i * 24 -
              (1 - Math.exp(-d * 60)) * 22 * Math.exp(-d * 4) +
              noise(i + t),
          ];
        }),
      )
      .join(""),
  },
  {
    name: "Kochi",
    type: "iEEG",
    color: "#ae4086",
    path: [0, 1, 2]
      .map((i) =>
        curve(400, (t) => [
          400 * t,
          12 +
            i * 24 +
            Math.sin(t * 37 + i) * 5 +
            Math.cos(t * 173 + i) * 2 +
            8 * (noise(t + i) - 0.5),
        ]),
      )
      .join(""),
  },
];

// Reuse each path in the recording and batch so the crops stay exact.
export function Batch() {
  return (
    <div
      className="batch"
      role="img"
      aria-label="A sampler selects one window each from Perich spikes, Allen calcium imaging and Kochi iEEG for an example training batch."
    >
      <span>Recordings</span>
      <span>One batch</span>
      {signals.map(({ name, type, color, path }) => (
        <div className="source" key={name} style={{ color }}>
          <strong>
            {name}
            <small>{type}</small>
          </strong>
          <svg viewBox="0 0 400 72" preserveAspectRatio="none">
            <path
              d={path}
              stroke="currentColor"
              fill="none"
              opacity=".55"
              vectorEffect="non-scaling-stroke"
            />
            <rect
              className="extract"
              width="80"
              height="72"
              fill="currentColor"
              fillOpacity=".18"
              stroke="currentColor"
              strokeWidth="2"
            />
          </svg>
          <b>→</b>
          <svg viewBox="0 0 80 72" preserveAspectRatio="none">
            <path
              className="crop"
              d={path}
              stroke="currentColor"
              fill="none"
              strokeWidth="1.25"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        </div>
      ))}
    </div>
  );
}
