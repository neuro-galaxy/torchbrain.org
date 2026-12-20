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
    top: "md:justify-start md:pt-9 md:pb-7 tall:pt-16 tall:pb-10",
    center: "md:justify-center md:py-7 tall:py-10",
    fill: "md:pt-9 md:pb-10 tall:pt-16 tall:pb-16",
  }[align];
  return (
    <section
      id={id}
      data-snap
      className={`relative scroll-mt-13 px-4 py-10 max-md:border-t max-md:border-white/[0.07] sm:px-8 md:flex md:min-h-[calc(100svh-52px)] md:flex-col ${layout} ${className}`}
    >
      <div
        className={`mx-auto w-full max-w-[1200px] ${align === "fill" ? "md:flex md:flex-1 md:flex-col" : ""}`}
      >
        {children}
      </div>
    </section>
  );
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <div className="font-mono text-[12px] tracking-[0.04em] text-gray-400 uppercase">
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
      className={`mt-3 text-[28px] leading-[1.15] font-semibold tracking-[-0.02em] text-balance text-white md:text-[34px] tall:text-[40px] ${className}`}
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
      className={`text-[15px]/6 text-pretty text-gray-300 tall:text-base/7 ${className}`}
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
      className={`inline-flex items-center gap-1.5 text-sm text-flame transition hover:text-orange-300 ${className}`}
    >
      {children}
      <ArrowRightIcon />
    </a>
  );
}

/** Inline code in prose. `color` replaces the default text color. */
export function C({
  children,
  className: color = "text-gray-100",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <code
      className={`rounded-[3px] bg-white/[0.06] px-1 py-px font-mono whitespace-nowrap text-[0.86em] ${color}`}
    >
      {children}
    </code>
  );
}
