import { useId } from "react";
import { rng, spikeTrain, trace } from "../lib/rng";

/* All figures are static, seeded SVG drawn with the page's ink + paper
   palette. They read top-to-bottom like specimen plates; nothing animates. */

const INK = "var(--ink)";
const MUTED = "var(--ink-3)";
const RED = "var(--red)";
const BLUE = "var(--blue)";
const RULE = "var(--rule)";

function Svg({
  w,
  h,
  title,
  desc,
  children,
}: {
  w: number;
  h: number;
  title: string;
  desc: string;
  children: React.ReactNode;
}) {
  const id = useId();
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      role="img"
      aria-labelledby={`${id}t ${id}d`}
      className="fig-svg"
    >
      <title id={`${id}t`}>{title}</title>
      <desc id={`${id}d`}>{desc}</desc>
      {children}
    </svg>
  );
}

function Label({
  x,
  y,
  children,
  anchor = "start",
  fill = MUTED,
}: {
  x: number;
  y: number;
  children: React.ReactNode;
  anchor?: "start" | "middle" | "end";
  fill?: string;
}) {
  return (
    <text x={x} y={y} textAnchor={anchor} className="fig-label" fill={fill}>
      {children}
    </text>
  );
}

/* -------------------------------------------------------------------------- */
/* Fig. 1: one recording, many clocks, sliced as a whole                      */
/* -------------------------------------------------------------------------- */

export function RecordingFigure() {
  const X0 = 180;
  const S = 135; // px per second
  const x = (t: number) => X0 + t * S;
  const T0 = 1;
  const T1 = 3;
  const inWin = (t: number) => t >= T0 && t < T1;

  const r = rng(7);
  const units = Array.from({ length: 9 }, (_, i) =>
    spikeTrain(r, 3 + r() * 9, 4).map((t) => ({ t, i })),
  ).flat();

  const lfp = [0, 1, 2].map((k) => trace(x(0), x(4), 200 + k * 26, 7, 11 + k));
  const vel = trace(x(0), x(4), 298, 13, 41, 160);
  const trials = [
    [0.15, 0.95],
    [1.15, 1.9],
    [2.1, 2.95],
    [3.1, 3.85],
  ];

  return (
    <Svg
      w={740}
      h={400}
      title="A torch_brain recording sliced between 1 and 3 seconds"
      desc="Spikes, three LFP channels, hand velocity and trial intervals share one time axis. A highlighted window from 1 to 3 seconds selects the same span of every modality at once."
    >
      <defs>
        <clipPath id="win">
          <rect x={x(T0)} y={0} width={(T1 - T0) * S} height={400} />
        </clipPath>
        <pattern
          id="hatch"
          width="6"
          height="6"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <line x1="0" y1="0" x2="0" y2="6" stroke={RED} strokeWidth="1" />
        </pattern>
      </defs>

      {/* window */}
      <rect
        x={x(T0)}
        y={22}
        width={(T1 - T0) * S}
        height={332}
        fill="var(--red-wash)"
      />
      <line x1={x(T0)} x2={x(T0)} y1={14} y2={360} stroke={RED} />
      <line x1={x(T1)} x2={x(T1)} y1={14} y2={360} stroke={RED} />
      <text x={x(T0) + 6} y={14} className="fig-code" fill={RED}>
        data.slice(1.0, 3.0)
      </text>

      {/* row labels */}
      {[
        ["spikes", "IrregularTimeSeries", 78],
        ["lfp", "RegularTimeSeries · 250 Hz", 226],
        ["hand.vel", "RegularTimeSeries · 100 Hz", 298],
        ["trials", "Interval", 336],
      ].map(([name, kind, y]) => (
        <g key={name as string}>
          <text x={0} y={(y as number) - 4} className="fig-code" fill={INK}>
            {name}
          </text>
          <Label x={0} y={(y as number) + 10}>
            {kind}
          </Label>
        </g>
      ))}

      {/* spikes */}
      {units.map(({ t, i }, k) => (
        <line
          key={k}
          x1={x(t)}
          x2={x(t)}
          y1={36 + i * 11}
          y2={44 + i * 11}
          stroke={inWin(t) ? INK : MUTED}
          strokeOpacity={inWin(t) ? 1 : 0.45}
          strokeWidth={1.3}
        />
      ))}

      {/* lfp + velocity, faded everywhere then re-drawn inside the window */}
      {[...lfp, vel].map((d, k) => (
        <g key={k}>
          <path d={d} fill="none" stroke={MUTED} strokeOpacity={0.4} />
          <path
            d={d}
            fill="none"
            stroke={k === 3 ? BLUE : INK}
            strokeWidth={1.2}
            clipPath="url(#win)"
          />
        </g>
      ))}

      {/* trials */}
      {trials.map(([a, b], k) => {
        const hit = a < T1 && b > T0;
        return (
          <rect
            key={k}
            x={x(a)}
            y={328}
            width={(b - a) * S}
            height={12}
            fill={hit ? "url(#hatch)" : "none"}
            stroke={hit ? RED : MUTED}
            strokeOpacity={hit ? 1 : 0.6}
          />
        );
      })}

      {/* time axis */}
      <line x1={x(0)} x2={x(4)} y1={372} y2={372} stroke={INK} />
      {[0, 1, 2, 3, 4].map((t) => (
        <g key={t}>
          <line x1={x(t)} x2={x(t)} y1={372} y2={377} stroke={INK} />
          <Label x={x(t)} y={392} anchor="middle">
            {t} s
          </Label>
        </g>
      ))}
    </Svg>
  );
}

/* -------------------------------------------------------------------------- */
/* Fig. 2: lazy loading, only touched chunks are read                         */
/* -------------------------------------------------------------------------- */

export function LazyFigure() {
  const rows = [
    ["spikes.timestamps", true],
    ["spikes.unit_index", true],
    ["lfp.raw", false],
    ["hand.vel", true],
    ["eye.pos", false],
    ["trials.start / end", false],
  ] as const;
  const cols = 16;
  const W = 22;
  const X0 = 170;
  const win = [5, 10]; // chunk columns inside the slice
  return (
    <Svg
      w={560}
      h={250}
      title="Lazy loading reads only the chunks you need"
      desc="A grid of on-disk chunks: rows are attributes, columns are time. Only the chunks inside the time window and belonging to attributes that were accessed are filled in, a small fraction of the file."
    >
      {rows.map(([name, used], ri) => (
        <g key={name}>
          <text
            x={X0 - 12}
            y={30 + ri * 30 + 15}
            textAnchor="end"
            className="fig-code"
            fill={used ? INK : MUTED}
          >
            {name}
          </text>
          {Array.from({ length: cols }, (_, ci) => {
            const read = used && ci >= win[0] && ci < win[1];
            return (
              <rect
                key={ci}
                x={X0 + ci * (W + 1.5)}
                y={30 + ri * 30}
                width={W}
                height={22}
                fill={read ? RED : "var(--paper-2)"}
                stroke={read ? RED : RULE}
              />
            );
          })}
        </g>
      ))}
      <path
        d={`M${X0 + win[0] * (W + 1.5) - 2},214 v8 H${X0 + win[1] * (W + 1.5) - 2} v-8`}
        fill="none"
        stroke={RED}
      />
      <text
        x={X0 + ((win[0] + win[1]) / 2) * (W + 1.5)}
        y={240}
        textAnchor="middle"
        className="fig-code"
        fill={RED}
      >
        slice(t0, t1)
      </text>
      <Label x={X0} y={18}>
        on disk (HDF5), one cell = one chunk →
      </Label>
    </Svg>
  );
}

/* -------------------------------------------------------------------------- */
/* Fig. 3: samplers decide which windows become samples                        */
/* -------------------------------------------------------------------------- */

export function SamplerFigure() {
  const X0 = 210;
  const S = 32; // px per second, 0..10 s
  const x = (t: number) => X0 + t * S;
  const domain = [
    [0, 3.6],
    [4.4, 7.2],
    [7.8, 10],
  ];
  const trials = [
    [0.3, 1.5],
    [1.9, 3.3],
    [4.7, 5.6],
    [5.9, 7.0],
    [8.1, 9.6],
  ];
  const r = rng(3);
  const random: number[][] = [];
  domain.forEach(([a, b]) => {
    for (let start = a + r() * ((b - a) % 1); start + 1 <= b; start += 1) {
      random.push([start, start + 1]);
    }
  });
  const seq: number[][] = [];
  domain.forEach(([a, b]) => {
    for (let s = a; s + 1 <= b + 1e-6; s += 1) seq.push([s, s + 1]);
  });

  const rows: [string, string, number[][], string][] = [
    ["sampling intervals", "dataset.get_sampling_intervals()", domain, MUTED],
    ["RandomFixedWindowSampler", "random 1 s windows, reshuffled", random, RED],
    [
      "SequentialFixedWindowSampler",
      "tiled windows, for evaluation",
      seq,
      BLUE,
    ],
    ["TrialSampler", "one sample per trial", trials, INK],
  ];

  return (
    <Svg
      w={560}
      h={250}
      title="Three samplers over the same recording"
      desc="Sampling intervals with gaps are shown on top. Below, a random fixed window sampler tiles one-second windows with a random offset; a sequential sampler tiles them; a trial sampler uses each trial as one sample."
    >
      {rows.map(([name, note, ivs, color], ri) => {
        const y = 22 + ri * 56;
        return (
          <g key={name}>
            <text x={0} y={y + 10} className="fig-code" fill={INK}>
              {name}
            </text>
            <Label x={0} y={y + 26}>
              {note}
            </Label>
            <line x1={x(0)} x2={x(10)} y1={y + 12} y2={y + 12} stroke={RULE} />
            {ivs.map(([a, b], k) => {
              return (
                <rect
                  key={k}
                  x={x(a)}
                  y={y + 6}
                  width={(b - a) * S - (ri === 2 || ri === 1 ? 2 : 0)}
                  height={ri === 0 ? 12 : 10}
                  fill={ri === 0 ? "var(--paper-2)" : color}
                  fillOpacity={ri === 1 ? 0.55 : ri === 0 ? 1 : 0.85}
                  stroke={ri === 0 ? MUTED : color}
                />
              );
            })}
          </g>
        );
      })}
      <line x1={x(0)} x2={x(10)} y1={238} y2={238} stroke={INK} />
      {[0, 5, 10].map((t) => (
        <Label key={t} x={x(t)} y={250} anchor="middle">
          {t} s
        </Label>
      ))}
    </Svg>
  );
}

/* -------------------------------------------------------------------------- */
/* Fig. 4: many recordings, one model                                          */
/* -------------------------------------------------------------------------- */

export function MultiRecordingFigure() {
  const sessions = [
    {
      name: "perich_miller_population_2018",
      units: 14,
      kind: "Utah array, M1",
      color: "var(--color-spikes)",
    },
    {
      name: "allen_visual_coding_ophys_2016",
      units: 8,
      kind: "2-photon, V1",
      color: "var(--color-calcium)",
    },
    {
      name: "pei_pandarinath_nlb_2021",
      units: 18,
      kind: "Utah array, PMd",
      color: "var(--color-spikes)",
    },
  ];
  let y = 18;
  const blocks = sessions.map((s, k) => {
    const r = rng(20 + k);
    const h = s.units * 5 + 6;
    const b = { ...s, y, h, r };
    y += h + 26;
    return b;
  });
  const total = y - 26;
  const mid = total / 2 + 8;

  return (
    <Svg
      w={560}
      h={total + 30}
      title="Recordings with different numbers of units feed one model"
      desc="Three recordings from different labs and modalities, with 14, 8 and 18 units, each map their units to learned embeddings and flow into one shared model."
    >
      {blocks.map((b) => (
        <g key={b.name}>
          <text x={0} y={b.y - 4} className="fig-code" fill={INK}>
            {b.name}
          </text>
          <rect
            x={0}
            y={b.y}
            width={200}
            height={b.h}
            fill="var(--paper-2)"
            stroke={RULE}
          />
          {Array.from({ length: b.units }, (_, u) =>
            b.color === "var(--color-calcium)" ? (
              <path
                key={u}
                stroke={b.color}
                strokeWidth="1"
                fill="none"
                d={Array.from({ length: 189 }, (_, x) => {
                  const dt = (x + 21 * u) % (45 + u * 7);
                  const amp = 4 * (1 - Math.exp(-dt / 2)) * Math.exp(-dt / 15);
                  return (
                    (x ? "L" : "M") +
                    (6 + x) +
                    " " +
                    (b.y + 7 + 5 * u - amp).toFixed(2)
                  );
                }).join("")}
              />
            ) : (
              spikeTrain(b.r, 2 + b.r() * 8, 1).map((t, k) => (
                <line
                  key={`${u}-${k}`}
                  x1={6 + t * 188}
                  x2={6 + t * 188}
                  y1={b.y + 4 + u * 5}
                  y2={b.y + 7.5 + u * 5}
                  stroke={b.color}
                  strokeWidth={1.2}
                />
              ))
            ),
          )}
          <Label x={206} y={b.y + 10}>
            {b.units} units
          </Label>
          <Label x={206} y={b.y + 22}>
            {b.kind}
          </Label>
          <path
            d={`M296,${b.y + b.h / 2} C340,${b.y + b.h / 2} 340,${mid} 384,${mid}`}
            fill="none"
            stroke={INK}
            strokeWidth={1}
          />
        </g>
      ))}
      <rect
        x={384}
        y={mid - 46}
        width={170}
        height={92}
        fill="none"
        stroke={INK}
        strokeWidth={1.5}
      />
      <text
        x={469}
        y={mid - 16}
        textAnchor="middle"
        className="fig-code"
        fill={INK}
      >
        InfiniteVocabEmbedding
      </text>
      <line x1={398} x2={540} y1={mid - 4} y2={mid - 4} stroke={RULE} />
      <text
        x={469}
        y={mid + 18}
        textAnchor="middle"
        className="fig-serif"
        fill={INK}
      >
        one model
      </text>
      <Label x={469} y={mid + 34} anchor="middle">
        shared weights
      </Label>
    </Svg>
  );
}

/* -------------------------------------------------------------------------- */
/* Fig. 5: pad vs chain collation                                              */
/* -------------------------------------------------------------------------- */

export function CollateFigure() {
  const lens = [5, 3, 7];
  const colors = [RED, BLUE, "var(--ochre)"];
  const C = 22;
  const max = Math.max(...lens);
  const chainX = 0;
  return (
    <Svg
      w={560}
      h={240}
      title="Two ways to batch variable-length samples"
      desc="Three samples of length 5, 3 and 7. Padding stacks them into a 3 by 7 grid with masked empty cells. Chaining concatenates them into one row of 15 tokens with a batch index for each token."
    >
      <text x={0} y={14} className="fig-code" fill={INK}>
        pad(...)
      </text>
      <Label x={70} y={14}>
        → (B, T_max) + mask
      </Label>
      {lens.map((n, r) =>
        Array.from({ length: max }, (_, c) => (
          <rect
            key={`${r}${c}`}
            x={c * (C + 2)}
            y={26 + r * (C + 2)}
            width={C}
            height={C}
            fill={c < n ? colors[r] : "url(#padhatch)"}
            fillOpacity={c < n ? 0.85 : 1}
            stroke={c < n ? colors[r] : RULE}
          />
        )),
      )}
      <defs>
        <pattern
          id="padhatch"
          width="5"
          height="5"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <line x1="0" y1="0" x2="0" y2="5" stroke={RULE} strokeWidth="1.2" />
        </pattern>
      </defs>

      <text x={chainX} y={140} className="fig-code" fill={INK}>
        chain(...)
      </text>
      <Label x={chainX + 84} y={140}>
        → (ΣT,) + batch index
      </Label>
      {lens
        .flatMap((n, r) => Array.from({ length: n }, () => r))
        .map((r, i) => (
          <g key={i}>
            <rect
              x={chainX + i * (C + 2)}
              y={152}
              width={C}
              height={C}
              fill={colors[r]}
              fillOpacity={0.85}
              stroke={colors[r]}
            />
            <text
              x={chainX + i * (C + 2) + C / 2}
              y={196}
              textAnchor="middle"
              className="fig-code"
              fill={MUTED}
            >
              {r}
            </text>
          </g>
        ))}
      <Label x={0} y={222}>
        no wasted compute on padding; ideal for token-based models
      </Label>
    </Svg>
  );
}

/* -------------------------------------------------------------------------- */
/* Fig. 6: augmentations as small multiples                                    */
/* -------------------------------------------------------------------------- */

export function TransformsFigure() {
  const r = rng(99);
  const base = Array.from({ length: 10 }, (_, u) =>
    spikeTrain(r, 4 + r() * 8, 1).map((t) => ({ t, u })),
  ).flat();
  const dropped = new Set([1, 4, 5, 8]);
  const W = 160;
  const H = 70;
  const panels = [
    {
      name: "original",
      draw: (t: number, u: number) => ({ x: t * W, ok: true, u }),
    },
    {
      name: "UnitDropout",
      draw: (t: number, u: number) => ({ x: t * W, ok: !dropped.has(u), u }),
    },
    {
      name: "RandomTimeScaling",
      draw: (t: number, u: number) => ({ x: t * W * 0.72, ok: true, u }),
    },
    {
      name: "RandomCrop",
      draw: (t: number, u: number) => ({
        x: (t - 0.3) * W * 2,
        ok: t >= 0.3 && t < 0.8,
        u,
      }),
    },
  ];
  return (
    <Svg
      w={720}
      h={118}
      title="The same spikes under three augmentations"
      desc="A raster of ten units is shown as recorded, with four units dropped, compressed in time, and cropped to a shorter window."
    >
      {panels.map((p, k) => {
        const ox = k * (W + 26);
        return (
          <g key={p.name} transform={`translate(${ox},0)`}>
            <text
              x={0}
              y={12}
              className="fig-code"
              fill={k === 0 ? MUTED : INK}
            >
              {p.name}
            </text>
            <rect
              x={0}
              y={22}
              width={W}
              height={H}
              fill="var(--paper-2)"
              stroke={RULE}
            />
            {base.map(({ t, u }, i) => {
              const d = p.draw(t, u);
              if (!d.ok || d.x > W - 2) return null;
              return (
                <line
                  key={i}
                  x1={d.x + 1}
                  x2={d.x + 1}
                  y1={26 + u * 6.4}
                  y2={30.5 + u * 6.4}
                  stroke={k === 0 ? MUTED : INK}
                  strokeWidth={1.2}
                />
              );
            })}
            {k === 1 &&
              [...dropped].map((u) => (
                <line
                  key={u}
                  x1={2}
                  x2={W - 2}
                  y1={28 + u * 6.4}
                  y2={28 + u * 6.4}
                  stroke={RED}
                  strokeDasharray="2 3"
                />
              ))}
            {k > 0 && (
              <text x={-14} y={60} className="fig-serif" fill={MUTED}>
                →
              </text>
            )}
          </g>
        );
      })}
      <Label x={0} y={112}>
        applied on the fly inside __getitem__, composable with Compose /
        RandomChoice
      </Label>
    </Svg>
  );
}

/* -------------------------------------------------------------------------- */
/* Tiny modality glyphs for the brainset catalogue                             */
/* -------------------------------------------------------------------------- */

export function ModalityGlyph({ kind }: { kind: string }) {
  const color =
    kind === "Spiking"
      ? "var(--color-spikes)"
      : kind === "Calcium imaging"
        ? "var(--color-calcium)"
        : kind === "iEEG"
          ? "var(--color-ieeg)"
          : "var(--color-eeg)";
  let body: React.ReactNode;
  if (kind === "Spiking") {
    body = [6, 14, 17, 29, 41, 44, 52, 63, 70].map((x) => (
      <line
        key={x}
        x1={x}
        x2={x}
        y1={6}
        y2={18}
        stroke={color}
        strokeWidth={1.6}
      />
    ));
  } else if (kind === "Calcium imaging") {
    body = (
      <path
        d="M0,18 L10,18 L13,5 Q18,12 26,16 Q32,18 36,18 L44,18 L47,8 Q52,14 60,17 L76,18"
        fill="none"
        stroke={color}
        strokeWidth={1.6}
      />
    );
  } else {
    // draw wide, then squash horizontally so the trace has more cycles
    body = (
      <path
        transform="scale(0.1 1)"
        d={trace(
          0,
          760,
          12,
          kind === "EEG" ? 5 : 7,
          kind === "EEG" ? 5 : 9,
          90,
        )}
        fill="none"
        stroke={color}
        strokeWidth={1.4}
        vectorEffect="non-scaling-stroke"
      />
    );
  }
  return (
    <svg viewBox="0 0 76 24" className="glyph" aria-hidden="true">
      {body}
    </svg>
  );
}
