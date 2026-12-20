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

/**
 * A document section's head: small label, one-sentence headline, short lead.
 * `stack` puts the lead under the headline; `split` sets the lead beside it;
 * `wide` lets the headline run across the page.
 */
export function SectionHead({
  label,
  title,
  children,
  layout = "stack",
}: {
  label: string;
  title: ReactNode;
  children?: ReactNode;
  layout?: "stack" | "split" | "wide";
}) {
  const lead = children && (
    <div className="space-y-4 text-[16px] leading-[1.65] text-[#2b2f36] sm:text-[17px]">
      {children}
    </div>
  );
  if (layout === "split") {
    return (
      <header className="grid gap-x-14 gap-y-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div>
          <p className="text-[14px] font-medium text-mute">{label}</p>
          <h2 className="mt-2 text-[26px] leading-[1.2] font-semibold tracking-[-0.018em] text-balance sm:text-[32px]">
            {title}
          </h2>
        </div>
        {lead && <div className="max-w-[640px] lg:pt-[29px]">{lead}</div>}
      </header>
    );
  }
  return (
    <header className={layout === "wide" ? "" : "max-w-[680px]"}>
      <p className="text-[14px] font-medium text-mute">{label}</p>
      <h2
        className={`mt-2 font-semibold tracking-[-0.018em] text-balance ${
          layout === "wide"
            ? "max-w-[980px] text-[28px] leading-[1.15] sm:text-[40px]"
            : "text-[26px] leading-[1.2] sm:text-[32px]"
        }`}
      >
        {title}
      </h2>
      {lead && <div className="mt-4 max-w-[680px]">{lead}</div>}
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
      className={`scroll-mt-16 border-t border-rule py-14 sm:py-16 ${className}`}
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
