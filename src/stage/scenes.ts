// The scene model. Each text step has a keyframe of scene parameters; the
// stage interpolates between keyframes with the scroll progress `p`, so the
// picture is a pure function of `p` (plus wall-clock time for ambient motion).

export interface SceneParams {
  span: number; // visible seconds of the recording (12 -> 60), interpolated in log
  alive: number; // the hero's slow drift through the recording
  types: number; // lane types and colors resolve
  slice: number; // the slice window
  dim: number; // everything outside the window dims
  readout: number; // per-field counts in the window
  lazy: number; // the recording turns into outlines (on disk)
  loaded: number; // touched fields fill in, left to right
  strip: number; // lanes compress into one strip
  splits: number; // train / valid / test intervals
  sampler: number; // sampler windows on this recording
  wall: number; // camera pulls back to the wall of recordings
  wallSampler: number; // sampler windows over the whole wall
  batch: number; // picked windows fly to the batch
  pad: number; // padding fills the batch
  model: number; // arrow to model(**batch)
}

type Keys = keyof SceneParams;

const ZERO: SceneParams = {
  span: 12,
  alive: 0,
  types: 0,
  slice: 0,
  dim: 0,
  readout: 0,
  lazy: 0,
  loaded: 0,
  strip: 0,
  splits: 0,
  sampler: 0,
  wall: 0,
  wallSampler: 0,
  batch: 0,
  pad: 0,
  model: 0,
};

const k = (p: Partial<SceneParams>): SceneParams => ({ ...ZERO, ...p });

export const KEYFRAMES: SceneParams[] = [
  // 0 hero
  k({ alive: 1 }),
  // 1 stored by time
  k({ alive: 1, types: 1 }),
  // 2 one slice
  k({ types: 1, slice: 1, dim: 1, readout: 1 }),
  // 3 lazy
  k({ types: 1, slice: 1, dim: 1, lazy: 1, loaded: 1 }),
  // 4 samplers
  k({ span: 60, strip: 1, splits: 1, sampler: 1 }),
  // 5 many datasets
  k({ span: 60, strip: 1, splits: 1, wall: 1, wallSampler: 1 }),
  // 6 batches of uneven samples
  k({ span: 60, strip: 1, splits: 1, wall: 1, wallSampler: 0.25, batch: 1 }),
  // 7 pad, model
  k({ span: 60, strip: 1, splits: 1, wall: 1, batch: 1, pad: 1, model: 1 }),
];

export const NUM_SCENES = KEYFRAMES.length;

// Within the transition out of keyframe i, a parameter may move only during
// part of it, so that one thing happens at a time.
const STAGGER: Partial<Record<Keys, [number, number]>>[] = [
  {},
  {
    alive: [0, 0.55],
    slice: [0.25, 0.75],
    dim: [0.45, 1],
    readout: [0.6, 1],
  },
  { readout: [0, 0.3], lazy: [0, 0.4], loaded: [0.2, 0.85] },
  {
    slice: [0, 0.3],
    dim: [0, 0.3],
    lazy: [0, 0.3],
    loaded: [0, 0.3],
    types: [0, 0.3],
    strip: [0.05, 0.5],
    span: [0.15, 0.65],
    splits: [0.4, 0.8],
    sampler: [0.3, 0.65],
  },
  { sampler: [0.15, 0.55], wall: [0.05, 0.95], wallSampler: [0.55, 1] },
  { wallSampler: [0, 0.3], batch: [0.15, 1] },
  { wallSampler: [0, 0.3], pad: [0, 0.65], model: [0.45, 1] },
];

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

export function easeInOut(x: number) {
  x = clamp01(x);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/** Scene parameters at scroll progress p in [0, NUM_SCENES - 1]. */
export function sceneAt(p: number): SceneParams {
  p = Math.max(0, Math.min(NUM_SCENES - 1, p));
  const i = Math.min(NUM_SCENES - 2, Math.floor(p));
  const f = p - i;
  // Hold each keyframe a little around its step, transition in between.
  const u = clamp01((f - 0.12) / 0.76);
  const a = KEYFRAMES[i];
  const b = KEYFRAMES[i + 1];
  const stagger = STAGGER[i];
  const out = { ...a };
  for (const key of Object.keys(a) as Keys[]) {
    const range = stagger[key] ?? [0, 1];
    const e = easeInOut((u - range[0]) / (range[1] - range[0]));
    out[key] =
      key === "span"
        ? Math.exp(Math.log(a[key]) + (Math.log(b[key]) - Math.log(a[key])) * e)
        : a[key] + (b[key] - a[key]) * e;
  }
  return out;
}
