import { useCallback, useEffect, useRef, useState } from "react";
import { C, Reveal, Section } from "../components/Section";
import {
  setupCanvas,
  useAnimationFrame,
  useGrowingVisual,
  useShouldAnimate,
} from "../lib/hooks";
import { createPlate, turnAt, type PlateLayout } from "./multi-dataset/plate";
import { DATASETS } from "./multi-dataset/datasets";

const TEXT = {
  title: "Mix datasets in every batch.",
  // Small phones show fewer than 32 windows.
  lead: (
    <>
      Train one model across labs, species and recording types. Here, each batch
      holds <span className="hidden sm:inline">32 </span>short windows drawn
      from{" "}
      <span className="sm:whitespace-nowrap">
        all five datasets with <C>NestedDataset</C>.
      </span>
    </>
  ),
  note: "Signals are simulated.",
  figure:
    "One training batch, drawn as a grid of short recording windows from five datasets: monkey spikes, rat spikes, mouse calcium imaging, human iEEG and human EEG. Every few seconds a new batch with a new mix replaces it.",
};

function layoutFor(width: number, height: number): PlateLayout {
  if (width >= 900) {
    const pad = height > 420 ? 11 : 8;
    return { cols: 8, rows: 4, gap: 6, pad, weight: 1.5 };
  }
  if (width >= 600) return { cols: 4, rows: 8, gap: 6, pad: 8, weight: 1.5 };
  const rows = height > 380 ? 8 : 4;
  return { cols: 4, rows, gap: 4, pad: 6, weight: 1 };
}

function maxHeight(width: number) {
  if (width >= 900) return 0.6 * width;
  return width >= 600 ? 0.95 * width : 1.5 * width;
}

function Plate() {
  const { outerRef, outerStyle, visualRef, size } = useGrowingVisual<
    HTMLDivElement,
    HTMLDivElement
  >(maxHeight);
  const [viewRef, animate, reduced] = useShouldAnimate<HTMLDivElement>();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawRef = useRef<((t: number) => void) | null>(null);
  const timeRef = useRef(0);
  const [turn, setTurn] = useState(-1);
  const { width, height } = size;
  const { cols, gap } = layoutFor(width, height);

  useEffect(() => {
    if (!canvasRef.current || width === 0 || height === 0) return;
    const ctx = setupCanvas(canvasRef.current, width, height);
    if (!ctx) return;
    drawRef.current = createPlate(ctx, width, layoutFor(width, height));
    drawRef.current(timeRef.current);
  }, [width, height]);

  const onFrame = useCallback((dt: number) => {
    timeRef.current += dt;
    drawRef.current?.(timeRef.current);
    setTurn(turnAt(timeRef.current));
  }, []);
  useAnimationFrame(onFrame, animate && width > 0);

  // The first and last names line up with the first and last windows.
  const lastCol = `calc((100% + ${gap}px) / ${cols} - ${gap}px)`;

  return (
    <div ref={outerRef} className="flex grow flex-col" style={outerStyle}>
      <Reveal className="flex grow flex-col">
        <div ref={viewRef} className="flex grow flex-col gap-5 sm:gap-6">
          <div ref={visualRef} className="relative min-h-52 grow sm:min-h-80">
            <canvas ref={canvasRef} aria-hidden className="absolute" />
          </div>
          <p className="sr-only">{TEXT.figure}</p>
          <ul
            className="grid"
            style={{ gridTemplateColumns: `repeat(4, 1fr) ${lastCol}` }}
            aria-hidden
          >
            {DATASETS.map((d, i) => (
              <li
                key={d.key}
                className="whitespace-nowrap transition-opacity duration-800 ease-in-out"
                style={{
                  opacity: turn < 0 || reduced ? 0.9 : turn === i ? 1 : 0.6,
                }}
              >
                <div className="text-[13px]/5 font-medium sm:text-base/6">
                  {d.species}{" "}
                  <span className="block lg:inline" style={{ color: d.color }}>
                    {d.modality}
                    <span className="hidden lg:inline">{d.more}</span>
                  </span>
                </div>
                <div className="hidden font-mono text-xs/5 text-gray-400 lg:block">
                  {d.cls}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </Reveal>
    </div>
  );
}

function MultiDataset() {
  return (
    <Section
      id="multi-dataset"
      eyebrow="Multi-dataset training"
      title={TEXT.title}
      lead={
        <>
          {TEXT.lead}
          {/* on the lead's last line, above the figure's right edge */}
          <span className="relative top-0.5 float-right text-xs/6 text-gray-500 sm:text-xs/7">
            {TEXT.note}
          </span>
        </>
      }
    >
      <Plate />
    </Section>
  );
}

export default MultiDataset;
