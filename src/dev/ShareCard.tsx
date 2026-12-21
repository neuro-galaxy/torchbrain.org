// Dev-only: the composition for public/images/torchbrain-share.png (1200x630).
// Open http://localhost:<port>/?share in the dev server and screenshot it at
// 1200x630. Never part of the production build.

import NeuralBand from "../components/NeuralBand";

function ShareCard() {
  return (
    <div className="flex h-[630px] w-[1200px] flex-col overflow-hidden bg-white px-[72px] pt-[104px] pb-[60px]">
      <div className="flex items-center gap-10">
        <img src="/images/torchbrain.svg" alt="" className="h-[200px]" />
        <div>
          <div className="font-mono text-[84px] leading-none font-bold tracking-[-0.03em] text-ink">
            torch_brain
          </div>
          <div className="mt-6 max-w-[700px] text-[30px] leading-[1.35] text-body">
            A PyTorch-friendly open-source library for learning from neural
            data.
          </div>
        </div>
      </div>
      <div className="grow" />
      <NeuralBand className="h-[132px] w-full" />
    </div>
  );
}

export default ShareCard;
