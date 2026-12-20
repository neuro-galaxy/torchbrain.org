import type { ReactNode } from "react";
import { ArrowRightIcon } from "./Icons";

/**
 * A slide: on laptops and up it fills the screen below the nav bar and centers
 * its content vertically; on phones it is a plain block that scrolls.
 */
export function Slide({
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
      data-snap
      className={`relative scroll-mt-13 px-4 py-16 sm:px-8 md:flex md:min-h-[calc(100svh-52px)] md:flex-col md:justify-center md:py-7 tall:py-10 ${className}`}
    >
      <div className="mx-auto w-full max-w-[1200px]">{children}</div>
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
