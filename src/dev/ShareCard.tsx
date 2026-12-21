// Dev-only: the composition for public/images/torchbrain-share.png (1200x630).
// Open http://localhost:<port>/?share in the dev server and screenshot it at
// 1200x630 with reduced motion. Never part of the production build.

import HeroStrip from "../figures/HeroStrip";

function ShareCard() {
  return (
    <div className="flex h-[630px] w-[1200px] flex-col justify-between overflow-hidden bg-white pt-14 pb-12">
      <div className="px-16">
        <div className="flex items-center gap-3.5">
          <img src="/images/torchbrain.svg" alt="" className="size-14" />
          <span className="font-mono text-[30px] font-bold tracking-[-0.01em]">
            torch_brain
          </span>
        </div>
        <div className="mt-9 max-w-[1000px] text-[76px] leading-[0.98] font-semibold tracking-[-0.04em]">
          Train deep learning models on neural recordings.
        </div>
      </div>
      <HeroStrip />
    </div>
  );
}

export default ShareCard;
