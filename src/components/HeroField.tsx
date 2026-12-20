import { useEffect, useRef } from "react";

/**
 * Generative hero art: a receding sheet of spike rasters.
 *
 * Each row is one neuron. Spikes are generated with a Poisson process whose
 * rate follows travelling population waves, so the sheet shows structured
 * activity rather than noise. Time flows right to left. A cool "slice" window
 * stays fixed in place: spikes brighten as they pass through it, which is the
 * library's core idea (time-based slicing) shown without any words.
 */

interface Row {
  spikes: number[]; // absolute spike times (s)
  phase: number;
  gain: number;
}

const WINDOW_SECONDS = 9; // seconds of activity visible across the sheet
const SLICE = [0.6, 0.73]; // slice window, as fraction of width

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

// far rows: deep ember, near rows: warm gold (the torch_brain flame)
function emberColor(d: number, alpha: number) {
  const r = Math.round(lerp(190, 255, d));
  const g = Math.round(lerp(40, 190, d * d));
  const b = Math.round(lerp(40, 90, d));
  return `rgba(${r},${g},${b},${alpha})`;
}

export default function HeroField() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const rand = mulberry32(7);

    let W = 0;
    let H = 0;
    let rows: Row[] = [];
    let T = 0; // simulation time (s)

    const rateAt = (i: number, n: number, t: number, row: Row) => {
      const u = i / n;
      // two travelling waves sweeping across the population
      const w1 = Math.max(0, Math.sin(1.3 * t - 9 * u + row.phase * 0.3));
      const w2 = Math.max(0, Math.sin(0.55 * t + 5 * u + 1.7));
      return 1.4 + row.gain * (12 * w1 ** 6 + 5 * w2 ** 8);
    };

    const build = () => {
      const n = W < 640 ? 46 : 74;
      rows = Array.from({ length: n }, () => ({
        spikes: [],
        phase: rand() * Math.PI * 2,
        gain: 0.4 + rand() * 1.2,
      }));
      // pre-fill so the first frame is already populated
      const dt = 1 / 60;
      for (let t = -WINDOW_SECONDS; t < 0; t += dt) {
        rows.forEach((row, i) => {
          if (rand() < rateAt(i, n, t, row) * dt) row.spikes.push(t);
        });
      }
      T = 0;
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      W = rect.width;
      H = rect.height;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      build();
    };

    // Project a point on the sheet (u in [0,1] across, d in [0,1] depth).
    const project = (u: number, d: number, t: number) => {
      const s = 0.38 + 0.62 * d; // perspective scale
      const cx = W * 0.56;
      const xw = u * W * 1.25 - W * 0.12;
      const x = cx + (xw - cx) * s;
      const narrow = W < 640;
      const horizon = H * (narrow ? 0.07 : 0.2);
      const floor = H * (narrow ? 0.6 : 1.02);
      const base = horizon + (floor - horizon) * d ** 1.25;
      const wave =
        Math.sin(u * 5.2 + t * 0.35 + d * 2.6) * 22 * s +
        Math.sin(u * 2.1 - t * 0.2 + d * 5) * 14 * s;
      return { x, y: base + wave, s };
    };

    const draw = () => {
      ctx.clearRect(0, 0, W, H);
      const n = rows.length;

      // slice band as a projected quad
      const near0 = project(SLICE[0], 1, T);
      const near1 = project(SLICE[1], 1, T);
      const far0 = project(SLICE[0], 0, T);
      const far1 = project(SLICE[1], 0, T);
      const g = ctx.createLinearGradient(0, far0.y, 0, near0.y);
      g.addColorStop(0, "rgba(140,210,255,0)");
      g.addColorStop(0.5, "rgba(140,210,255,0.06)");
      g.addColorStop(1, "rgba(140,210,255,0.12)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(far0.x, far0.y - 30);
      ctx.lineTo(far1.x, far1.y - 30);
      ctx.lineTo(near1.x, near1.y + 40);
      ctx.lineTo(near0.x, near0.y + 40);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "rgba(170,225,255,0.35)";
      ctx.lineWidth = 1;
      for (const [a, b] of [
        [far0, near0],
        [far1, near1],
      ]) {
        ctx.beginPath();
        ctx.moveTo(a.x, a.y - 30);
        ctx.lineTo(b.x, b.y + 40);
        ctx.stroke();
      }
      if (W >= 640) {
        ctx.font = "500 12px 'JetBrains Mono', monospace";
        ctx.fillStyle = "rgba(190,230,255,0.75)";
        ctx.fillText("data.slice(t₀, t₁)", far0.x - 4, far0.y - 42);
      }

      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";

      for (let i = 0; i < n; i++) {
        const d = i / (n - 1);
        const row = rows[i];

        // faint baseline reveals the shape of the sheet
        ctx.strokeStyle = emberColor(d, 0.07 + 0.1 * d);
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let k = 0; k <= 48; k++) {
          const p = project(k / 48, d, T);
          if (k === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();

        for (const st of row.spikes) {
          const u = 1 - (T - st) / WINDOW_SECONDS;
          if (u < 0 || u > 1) continue;
          const p = project(u, d, T);
          const inSlice = u > SLICE[0] && u < SLICE[1];
          const h = (inSlice ? 12 : 9) * p.s;
          ctx.lineWidth = (inSlice ? 2.2 : 1.5) * p.s;
          ctx.strokeStyle = inSlice
            ? `rgba(200,238,255,${0.45 + 0.55 * d})`
            : emberColor(d, 0.4 + 0.6 * d);
          ctx.beginPath();
          ctx.moveTo(p.x, p.y - h);
          ctx.lineTo(p.x, p.y + h * 0.25);
          ctx.stroke();
        }
      }
      ctx.globalCompositeOperation = "source-over";
    };

    const step = (dt: number) => {
      T += dt;
      const n = rows.length;
      rows.forEach((row, i) => {
        if (rand() < rateAt(i, n, T, row) * dt) row.spikes.push(T);
        while (row.spikes.length && row.spikes[0] < T - WINDOW_SECONDS) {
          row.spikes.shift();
        }
      });
    };

    resize();

    let raf = 0;
    let last = performance.now();
    let visible = true;
    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      step(dt);
      draw();
      raf = requestAnimationFrame(loop);
    };
    const start = () => {
      if (reduceMotion || raf || !visible || document.hidden) return;
      last = performance.now();
      raf = requestAnimationFrame(loop);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };

    draw();
    start();

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) start();
      else stop();
    });
    io.observe(canvas);

    const onVisibility = () => (document.hidden ? stop() : start());
    document.addEventListener("visibilitychange", onVisibility);

    const ro = new ResizeObserver(() => {
      resize();
      draw();
    });
    ro.observe(canvas);

    return () => {
      stop();
      io.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return <canvas ref={canvasRef} className="hero-field" aria-hidden="true" />;
}
