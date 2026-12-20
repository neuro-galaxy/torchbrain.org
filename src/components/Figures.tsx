// Hand-drawn SVG illustrations for the feature story.
// All data is generated from a fixed seed, so figures are stable across renders.

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* -------------------------------------------------------------------------- */
/* 1. One recording, many clocks: Data.slice() across modalities              */
/* -------------------------------------------------------------------------- */

const X0 = 150; // left edge of the time axis
const X1 = 760; // right edge (4 s)
const sx = (t: number) => X0 + ((X1 - X0) * t) / 4;

const rand1 = mulberry32(3);
const SPIKES = Array.from({ length: 6 }, () => {
  const out: number[] = [];
  let t = rand1() * 0.3;
  while (t < 4) {
    out.push(t);
    t += 0.08 + rand1() * 0.45;
  }
  return out;
});
const LFP = Array.from({ length: 81 }, (_, k) => {
  const t = (k / 80) * 4;
  return (
    Math.sin(t * 6.1) * 0.55 +
    Math.sin(t * 15.3 + 1) * 0.25 +
    Math.sin(t * 2.2) * 0.2
  );
});
const TRIALS = [
  [0.1, 0.9],
  [1.15, 1.85],
  [2.2, 3.05],
  [3.3, 3.9],
];

export function SliceFigure() {
  const lfpY = (v: number) => 230 + v * 26;
  return (
    <svg
      className="figure"
      viewBox="0 0 800 340"
      role="img"
      aria-label="A recording with spikes, LFP sampled at 250 Hz, and trial intervals. A window from 1 to 3 seconds slices all three consistently."
    >
      <defs>
        <linearGradient id="slice-fill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="var(--c-cool)" stopOpacity="0.16" />
          <stop offset="1" stopColor="var(--c-cool)" stopOpacity="0.04" />
        </linearGradient>
      </defs>

      {/* track labels */}
      <g className="fig-label">
        <text x="0" y="74">
          spikes
        </text>
        <text x="0" y="90" className="fig-sub">
          IrregularTimeSeries
        </text>
        <text x="0" y="226">
          lfp
        </text>
        <text x="0" y="242" className="fig-sub">
          RegularTimeSeries
        </text>
        <text x="0" y="296">
          trials
        </text>
        <text x="0" y="312" className="fig-sub">
          Interval
        </text>
      </g>

      {/* spikes */}
      {SPIKES.map((row, i) =>
        row.map((t, j) => {
          const inside = t >= 1 && t < 3;
          return (
            <line
              key={`${i}-${j}`}
              x1={sx(t)}
              x2={sx(t)}
              y1={34 + i * 16}
              y2={46 + i * 16}
              stroke={inside ? "var(--c-cool)" : "var(--c-ember)"}
              strokeOpacity={inside ? 1 : 0.55}
              strokeWidth="2"
              strokeLinecap="round"
            />
          );
        }),
      )}

      {/* lfp: line plus sample dots */}
      <polyline
        points={LFP.map((v, k) => `${sx((k / 80) * 4)},${lfpY(v)}`).join(" ")}
        fill="none"
        stroke="var(--c-ember)"
        strokeOpacity="0.55"
        strokeWidth="1.5"
      />
      {LFP.map((v, k) => {
        const t = (k / 80) * 4;
        const inside = t >= 1 && t < 3;
        return (
          <circle
            key={k}
            cx={sx(t)}
            cy={lfpY(v)}
            r={inside ? 2.4 : 1.6}
            fill={inside ? "var(--c-cool)" : "var(--c-ember)"}
            fillOpacity={inside ? 1 : 0.6}
          />
        );
      })}

      {/* trials */}
      {TRIALS.map(([a, b], i) => {
        const inside = a >= 1 && a < 3;
        return (
          <rect
            key={i}
            x={sx(a)}
            y={286}
            width={sx(b) - sx(a)}
            height={14}
            rx={7}
            fill={inside ? "var(--c-cool)" : "var(--c-ember)"}
            fillOpacity={inside ? 0.85 : 0.35}
          />
        );
      })}

      {/* slice window */}
      <rect
        x={sx(1)}
        y={18}
        width={sx(3) - sx(1)}
        height={300}
        fill="url(#slice-fill)"
      />
      <g stroke="var(--c-cool)" strokeWidth="1.5" fill="none">
        <path d={`M${sx(1) + 8},18 H${sx(1)} V318 H${sx(1) + 8}`} />
        <path
          d={`M${sx(3) - 8},18 H${sx(3)} V318 H${sx(3) - 8}`}
          strokeDasharray="4 4"
        />
      </g>
      <text x={sx(2)} y={12} textAnchor="middle" className="fig-code">
        data.slice(1.0, 3.0)
      </text>

      {/* time axis */}
      <g className="fig-axis">
        <line x1={X0} x2={X1} y1={332} y2={332} />
        {[0, 1, 2, 3, 4].map((t) => (
          <text key={t} x={sx(t)} y={340} textAnchor="middle">
            {t}s
          </text>
        ))}
      </g>
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. Lazy loading: only the requested window and attributes leave the disk   */
/* -------------------------------------------------------------------------- */

const ATTRS = [
  { name: "spikes.timestamps", used: true },
  { name: "spikes.unit_index", used: true },
  { name: "lfp.raw", used: false },
  { name: "hand.vel", used: true },
  { name: "eye.pos", used: false },
  { name: "trials", used: false },
];
const CHUNKS = 16; // time chunks across a 16 s recording
const READ = [5, 6, 7]; // chunks overlapping the requested window

export function LazyFigure() {
  const cw = 34;
  const ch = 26;
  const ox = 170;
  return (
    <svg
      className="figure"
      viewBox="0 0 760 240"
      role="img"
      aria-label="A grid of attributes by time chunks on disk. Only three time chunks of the three accessed attributes are read; everything else stays on disk."
    >
      {ATTRS.map((a, r) => (
        <g key={a.name}>
          <text
            x={ox - 14}
            y={22 + r * (ch + 8) + ch / 2 + 4}
            textAnchor="end"
            className={a.used ? "fig-label fig-on" : "fig-label fig-off"}
          >
            {a.name}
          </text>
          {Array.from({ length: CHUNKS }, (_, c) => {
            const lit = a.used && READ.includes(c);
            return (
              <rect
                key={c}
                x={ox + c * cw}
                y={22 + r * (ch + 8)}
                width={cw - 6}
                height={ch}
                rx={4}
                className={lit ? "chunk chunk-lit" : "chunk"}
                style={
                  lit
                    ? { animationDelay: `${(c - 5) * 0.25 + r * 0.1}s` }
                    : undefined
                }
              />
            );
          })}
        </g>
      ))}
      <path
        d={`M${ox + 5 * cw - 4},12 V${22 + ATTRS.length * (ch + 8)} M${ox + 8 * cw - 4},12 V${22 + ATTRS.length * (ch + 8)}`}
        stroke="var(--c-cool)"
        strokeDasharray="3 4"
      />
      <text
        x={ox + 6.5 * cw - 4}
        y={8}
        textAnchor="middle"
        className="fig-code"
      >
        [5s, 8s)
      </text>
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. Cross-dataset training: many modalities, one model                      */
/* -------------------------------------------------------------------------- */

const rand3 = mulberry32(11);

function signalPath(kind: string, y: number, x0: number, x1: number) {
  const pts: string[] = [];
  const n = 90;
  for (let k = 0; k <= n; k++) {
    const u = k / n;
    const x = x0 + (x1 - x0) * u;
    let v = 0;
    if (kind === "calcium") {
      // sparse transients: fast rise, slow decay
      for (const c of [0.12, 0.44, 0.71]) {
        const dt = u - c;
        if (dt > 0) v -= 16 * Math.exp(-dt * 18);
      }
    } else if (kind === "ieeg") {
      v = Math.sin(u * 70) * 5 + Math.sin(u * 23 + 1) * 6 + (rand3() - 0.5) * 5;
    } else {
      v = Math.sin(u * 22) * 9 * (0.6 + 0.4 * Math.sin(u * 4));
    }
    pts.push(`${x.toFixed(1)},${(y + v).toFixed(1)}`);
  }
  return `M${pts.join(" L")}`;
}

const STREAMS = [
  { kind: "spikes", label: "Spiking", color: "var(--c-spikes)", y: 50 },
  {
    kind: "calcium",
    label: "Calcium imaging",
    color: "var(--c-calcium)",
    y: 130,
  },
  { kind: "ieeg", label: "iEEG", color: "var(--c-ieeg)", y: 210 },
  { kind: "eeg", label: "EEG", color: "var(--c-eeg)", y: 290 },
];
const rand4 = mulberry32(5);
const SPIKE_TICKS = Array.from({ length: 4 }, () =>
  Array.from({ length: 22 }, () => rand4()),
);

export function CrossDatasetFigure() {
  const core = { x: 560, y: 170 };
  return (
    <svg
      className="figure"
      viewBox="0 0 800 340"
      role="img"
      aria-label="Spiking, calcium imaging, iEEG and EEG recordings flow through samplers into a single model."
    >
      <defs>
        <radialGradient id="core-glow">
          <stop offset="0" stopColor="#ffd27a" stopOpacity="0.9" />
          <stop offset="0.35" stopColor="#ff8a3d" stopOpacity="0.35" />
          <stop offset="1" stopColor="#ff5a2a" stopOpacity="0" />
        </radialGradient>
      </defs>

      {STREAMS.map((s, i) => (
        <g key={s.kind}>
          <text x="0" y={s.y - 24} className="fig-label" fill={s.color}>
            {s.label}
          </text>
          {s.kind === "spikes" ? (
            SPIKE_TICKS.map((row, r) =>
              row.map((u, k) => (
                <line
                  key={`${r}-${k}`}
                  x1={u * 260}
                  x2={u * 260}
                  y1={s.y - 14 + r * 8}
                  y2={s.y - 9 + r * 8}
                  stroke={s.color}
                  strokeWidth="1.6"
                />
              )),
            )
          ) : (
            <path
              d={signalPath(s.kind, s.y, 0, 260)}
              fill="none"
              stroke={s.color}
              strokeWidth="1.6"
            />
          )}
          {/* flow into the model */}
          <path
            d={`M270,${s.y} C400,${s.y} 430,${core.y} ${core.x - 40},${core.y}`}
            fill="none"
            stroke={s.color}
            strokeOpacity="0.35"
            strokeWidth="1.5"
          />
          <path
            d={`M270,${s.y} C400,${s.y} 430,${core.y} ${core.x - 40},${core.y}`}
            fill="none"
            stroke={s.color}
            strokeWidth="2.5"
            strokeLinecap="round"
            className="flow-dash"
            style={{ animationDelay: `${i * -0.7}s` }}
          />
        </g>
      ))}

      <circle cx={core.x} cy={core.y} r="110" fill="url(#core-glow)" />
      <circle
        cx={core.x}
        cy={core.y}
        r="40"
        fill="#120c08"
        stroke="#ffb35c"
        strokeWidth="1.5"
      />
      <text
        x={core.x}
        y={core.y - 2}
        textAnchor="middle"
        className="fig-code fig-core"
      >
        one
      </text>
      <text
        x={core.x}
        y={core.y + 14}
        textAnchor="middle"
        className="fig-code fig-core"
      >
        model
      </text>
      <path
        d={`M${core.x + 40},${core.y} H790`}
        stroke="#ffb35c"
        strokeWidth="1.5"
      />
      <text x={core.x + 60} y={core.y - 12} className="fig-label fig-on">
        decode · pretrain
      </text>
    </svg>
  );
}
