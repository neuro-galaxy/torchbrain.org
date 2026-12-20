import type { ReactNode } from "react";

/** Inline code in running text. */
export function C({ children }: { children: ReactNode }) {
  return <code className="ic">{children}</code>;
}

/** An inline link in running text. */
export function A({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a className="prose-link" href={href}>
      {children}
    </a>
  );
}

/** "Figure N." / "Listing N." label at the start of a caption. */
export function CaptionLabel({ children }: { children: ReactNode }) {
  return <span className="font-semibold text-ink">{children}</span>;
}

/** The page's content column. */
export function Container({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`mx-auto w-full max-w-[1200px] px-5 sm:px-8 ${className}`}>
      {children}
    </div>
  );
}

/** A document section: small label, one-sentence headline, short lead. */
export function SectionHead({
  label,
  title,
  children,
}: {
  label: string;
  title: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="max-w-[680px]">
      <p className="text-[14px] font-medium text-mute">{label}</p>
      <h2 className="mt-2 text-[26px] leading-[1.2] font-semibold tracking-[-0.018em] text-balance sm:text-[32px]">
        {title}
      </h2>
      {children && (
        <div className="mt-4 space-y-4 text-[16px] leading-[1.65] text-[#2b2f36] sm:text-[17px]">
          {children}
        </div>
      )}
    </header>
  );
}

/** A section of the document, separated from the previous by a hairline. */
export function Section({
  id,
  children,
  className = "",
}: {
  id: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      id={id}
      className={`scroll-mt-16 border-t border-rule py-16 sm:py-20 ${className}`}
    >
      <Container>{children}</Container>
    </section>
  );
}

/** A numbered figure with a caption. */
export function Figure({
  n,
  caption,
  children,
  className = "",
  wide = false,
}: {
  n: number;
  wide?: boolean;
  caption: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <figure id={`figure-${n}`} className={`scroll-mt-20 ${className}`}>
      {children}
      <figcaption
        className={`mt-4 text-[14px] leading-[1.55] text-mute ${wide ? "" : "max-w-[96ch]"}`}
      >
        <CaptionLabel>Figure {n}.</CaptionLabel> {caption}
      </figcaption>
    </figure>
  );
}
