import { useEffect, useState } from "react";
import { Reveal, Section } from "../components/Section";
import { BRAINSET_GROUPS, NUM_BRAINSETS, PAPERS } from "../lib/content";
import { useInView, usePrefersReducedMotion } from "../lib/hooks";

const TAG_COLORS: Record<string, string> = {
  Decoding: "#7dd3fc",
  "Self-supervised": "#c4b5fd",
  "Real-time decoding": "#6ee7b7",
  "Behavioral pretraining": "#fdba74",
  Multimodal: "#f9a8d4",
  Benchmark: "#fcd34d",
};

const STATS = [
  { value: NUM_BRAINSETS, label: "public brainsets" },
  { value: BRAINSET_GROUPS.length, label: "recording modalities" },
  { value: PAPERS.length, label: "papers and preprints" },
  { value: 3, label: "benchmarks built in" },
];

function CountUp({ value }: { value: number }) {
  const [ref, inView] = useInView<HTMLSpanElement>({
    once: true,
    threshold: 0.6,
  });
  const reduced = usePrefersReducedMotion();
  const [shown, setShown] = useState(0);

  useEffect(() => {
    if (!inView) return;
    let frame = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / 1200);
      setShown(Math.round(value * (1 - Math.pow(1 - p, 3))));
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [inView, value]);

  return (
    <span ref={ref} className="tabular-nums">
      {reduced ? value : shown}
    </span>
  );
}

function Research() {
  return (
    <Section
      id="research"
      eyebrow="Used in research"
      title="Powering a growing body of NeuroAI research."
      lead={
        <>
          <span className="font-mono text-white">torch_brain</span> was
          developed alongside the POYO family of models, and has since been used
          in ten more papers and preprints: self-supervised and behavioral
          pretraining, real-time decoding, multimodal modeling and benchmarks.
        </>
      }
    >
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {STATS.map((s, i) => (
          <Reveal key={s.label} delay={i * 80}>
            <div className="rounded-2xl border border-white/10 bg-white/[0.02] px-5 py-6">
              <div className="bg-[linear-gradient(135deg,#fde68a,#fb923c_55%,#ef4444)] bg-clip-text text-4xl font-extrabold text-transparent sm:text-5xl">
                <CountUp value={s.value} />
              </div>
              <div className="mt-2 text-sm text-gray-400">{s.label}</div>
            </div>
          </Reveal>
        ))}
      </div>

      <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {PAPERS.map((p, i) => {
          const color = TAG_COLORS[p.tag] ?? "#d1d5db";
          return (
            <Reveal key={p.name} delay={(i % 3) * 80}>
              <a
                href={p.url}
                className="group flex h-full flex-col rounded-2xl border border-white/10 bg-white/[0.02] p-5 transition duration-300 hover:-translate-y-1 hover:border-flame/40 hover:bg-white/[0.04]"
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="text-xl font-bold">{p.name}</span>
                  <span
                    className="shrink-0 rounded-full border px-2 py-0.5 text-[11px]"
                    style={{
                      color,
                      borderColor: `color-mix(in srgb, ${color} 35%, transparent)`,
                      background: `color-mix(in srgb, ${color} 8%, transparent)`,
                    }}
                  >
                    {p.tag}
                  </span>
                </div>
                <p className="mt-3 text-sm text-pretty text-gray-300">
                  {p.title}
                </p>
                <div className="mt-auto flex items-center justify-between pt-4 font-mono text-xs text-gray-500">
                  <span>{p.venue}</span>
                  <i
                    className="fa-solid fa-arrow-up-right-from-square text-gray-400 opacity-0 transition group-hover:opacity-100"
                    aria-hidden
                  ></i>
                </div>
              </a>
            </Reveal>
          );
        })}
      </div>
    </Section>
  );
}

export default Research;
