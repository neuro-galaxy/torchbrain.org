// Dev-only: the 1200x630 link card, rendered at /?share in `npm run dev` and
// screenshotted to public/images/torchbrain-share.png. Not in production.

import { useEffect, useRef } from "react";
import { drawFrame } from "../stage/draw";
import { sceneAt } from "../stage/scenes";
import { getWorld } from "../stage/world";

function ShareCard() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const W = 690;
    const H = 630;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const draw = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawFrame(ctx, getWorld(), sceneAt(2), { W, H, dpr, time: 0 });
    };
    draw();
    document.fonts.ready.then(draw);
  }, []);

  return (
    <div className="flex h-[630px] w-[1200px] overflow-hidden bg-bg">
      <div className="flex w-[510px] shrink-0 flex-col justify-between py-16 pr-6 pl-16">
        <div className="flex items-center gap-4">
          <img src="/images/torchbrain.svg" alt="" className="size-16" />
          <span className="text-[44px] font-semibold tracking-[-0.03em] text-ink">
            TorchBrain
          </span>
        </div>
        <div>
          <p className="text-[42px] leading-[1.08] font-medium tracking-[-0.028em] text-ink">
            The data layer for deep learning on neural recordings.
          </p>
          <p className="mt-6 font-mono text-[20px] text-ink2">
            pip install torch torch_brain
          </p>
        </div>
        <p className="font-mono text-[18px] text-ink3">torchbrain.org</p>
      </div>
      <canvas ref={ref} className="block" />
    </div>
  );
}

export default ShareCard;
