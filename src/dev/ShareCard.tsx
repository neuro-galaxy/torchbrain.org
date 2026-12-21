// Dev-only: the composition for public/images/torchbrain-share.png (1200x630).
// Open http://localhost:<port>/?share in the dev server and screenshot it at
// 1200x630 with reduced motion. Never part of the production build.

import HeroStrip from "../figures/HeroStrip";

function ShareCard() {
  return (
    <div className="flex h-[630px] w-[1200px] flex-col justify-between overflow-hidden bg-white px-14 pt-14 pb-12">
      <div>
        <div className="flex items-center gap-3.5">
          <img src="/images/torchbrain.svg" alt="" className="size-[52px]" />
          <span className="font-mono text-[30px] font-bold tracking-[-0.01em]">
            torch_brain
          </span>
        </div>
        <div className="mt-9 max-w-[1000px] text-[74px] leading-[1.03] font-semibold tracking-[-0.035em]">
          Train one model on recordings from many labs.
        </div>
      </div>
      <HeroStrip />
    </div>
  );
}

export default ShareCard;
