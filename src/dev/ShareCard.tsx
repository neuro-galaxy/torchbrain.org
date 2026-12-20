// Dev-only: the composition for public/images/torchbrain-share.png (1200x630).
// Open http://localhost:<port>/?share in the dev server and screenshot it at
// 1200x630 with reduced motion. Never part of the production build.

import DataFormatFigure from "../figures/DataFormatFigure";

function ShareCard() {
  return (
    <div className="flex h-[630px] w-[1200px] flex-col justify-center overflow-hidden bg-white px-12">
      <div className="flex items-center gap-4">
        <img src="/images/torchbrain.svg" alt="" className="size-[72px]" />
        <div>
          <div className="text-[56px] leading-none font-semibold tracking-[-0.025em]">
            TorchBrain
          </div>
          <div className="mt-2.5 text-[27px] leading-tight text-mute">
            Deep learning on heterogeneous neural datasets, with PyTorch.
          </div>
        </div>
      </div>
      <div className="mt-9">
        <DataFormatFigure />
      </div>
    </div>
  );
}

export default ShareCard;
