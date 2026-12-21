import { useRef } from "react";
import { Container } from "../components/Prose";
import PictureFigure from "../figures/picture/PictureFigure";

/** The second screen: the whole library in one live picture. */
function Picture() {
  const ref = useRef<HTMLElement | null>(null);
  return (
    <section
      id="picture"
      ref={ref}
      className="scroll-mt-0 pt-8 pb-10 lg:min-h-[100svh] lg:pt-[84px] short:pt-[76px]"
    >
      <Container>
        <p className="text-[14px] font-medium text-mute">
          Multi-dataset training
        </p>
        <h2 className="mt-1.5 text-[30px] leading-[1.12] font-semibold tracking-[-0.025em] text-balance sm:text-[40px] short:text-[34px]">
          Train on many datasets with one DataLoader.
        </h2>
        <PictureFigure fitTo={ref} className="mt-6 short:mt-5" />
        <p className="mt-3 text-[13px] text-mute">
          The signals are synthetic. Dataset names, sizes and the Perich session
          ids are real.
        </p>
      </Container>
    </section>
  );
}

export default Picture;
