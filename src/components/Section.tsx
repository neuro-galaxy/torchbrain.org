import type { ReactNode } from "react";
import { ArrowRightIcon } from "./Icons";

/**
 * A slide: on laptops and up it fills the screen below the nav bar and centers
 * its content vertically; on phones it is a plain block that scrolls.
 */
export function Slide({
  id,
  align = "center",
  children,
  className = "",
}: {
  id: string;
  /**
   * "top": the header sits on the same line on every such slide (slides with
   * a header row). "center": the content block is centered vertically (two
   * column slides). "fill": header on top, last block at the bottom.
   */
  align?: "top" | "center" | "fill";
  children: ReactNode;
  className?: string;
}) {
  const layout = {
    top: "md:justify-start md:pt-9 md:pb-7 short:pt-5 short:pb-4 tall:pt-16 tall:pb-10",
    center: "md:justify-center md:py-7 short:py-4 tall:py-10",
    fill: "md:pt-9 md:pb-10 tall:pt-16 tall:pb-16",
  }[align];
  return (
    <section
      id={id}
      data-snap
      className={`relative scroll-mt-13 px-5 py-12 max-md:border-t max-md:border-rule sm:px-8 md:flex md:min-h-[calc(100svh-52px)] md:flex-col ${layout} ${className}`}
    >
      <div
        className={`mx-auto w-full max-w-[1200px] ${align === "fill" ? "md:flex md:flex-1 md:flex-col" : ""}`}
      >
        {children}
      </div>
    </section>
  );
}

/** A small, serious line above a headline. */
export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <div className="text-[14px] leading-5 font-medium text-mute tall:text-[15px]">
      {children}
    </div>
  );
}

export function Title({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <h2
      className={`mt-2.5 text-[28px] leading-[1.12] font-semibold tracking-[-0.025em] text-balance text-ink md:text-[34px] tall:text-[40px] ${className}`}
    >
      {children}
    </h2>
  );
}

export function Lead({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <p
      className={`text-[15px]/[1.65] text-pretty text-body tall:text-[16px]/[1.65] ${className}`}
    >
      {children}
    </p>
  );
}

/** A link to read more, e.g. the relevant docs guide. */
export function More({
  href,
  children,
  className = "",
}: {
  href: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <a
      href={href}
      className={`group inline-flex items-center gap-1.5 text-[14px] font-medium text-accent transition-colors hover:text-accent-deep ${className}`}
    >
      <span className="underline decoration-accent/35 decoration-1 underline-offset-[3px] transition-colors group-hover:decoration-current">
        {children}
      </span>
      <ArrowRightIcon />
    </a>
  );
}

/** Inline code in prose. `className` replaces the default text color. */
export function C({
  children,
  className: color = "text-ink",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <code
      className={`font-mono text-[0.86em] tracking-[-0.01em] whitespace-nowrap ${color}`}
    >
      {children}
    </code>
  );
}
