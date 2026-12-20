// Small seeded RNG so the illustrations look the same on every render.
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Poisson-ish spike times in [0, duration) for a given rate (Hz).
export function spikeTrain(rand: () => number, rate: number, duration: number) {
  const out: number[] = [];
  let t = -Math.log(1 - rand()) / rate;
  while (t < duration) {
    out.push(t);
    t += -Math.log(1 - rand()) / rate;
  }
  return out;
}

// A smooth wiggly trace as an SVG path.
export function trace(
  x0: number,
  x1: number,
  y: number,
  amp: number,
  seed: number,
  n = 220,
) {
  const r = rng(seed);
  const comps = Array.from({ length: 4 }, (_, i) => ({
    f: 0.006 + i * 0.011 + r() * 0.01,
    p: r() * Math.PI * 2,
    a: amp / (i + 1.3),
  }));
  let d = "";
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    const v = comps.reduce((s, c) => s + c.a * Math.sin(x * c.f + c.p), 0);
    d += `${i === 0 ? "M" : "L"}${x.toFixed(1)},${(y + v).toFixed(1)}`;
  }
  return d;
}
