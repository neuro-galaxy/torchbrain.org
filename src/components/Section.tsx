import type { ReactNode } from "react";
import { useInView, usePrefersReducedMotion } from "../lib/hooks";

/** Fades and lifts its children in, the first time they scroll into view. */
export function Reveal({
  children,
  delay = 0,
  className = "",
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  const [ref, inView] = useInView<HTMLDivElement>({
    once: true,
    rootMargin: "0px 0px -8% 0px",
  });
  const reduced = usePrefersReducedMotion();
  const shown = inView || reduced;
  return (
    <div
      ref={ref}
      className={`transition-[opacity,translate] duration-700 ease-out ${
        shown ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0"
      } ${className}`}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </div>
  );
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center gap-3 font-mono text-xs uppercase tracking-[0.2em] text-flame sm:text-sm">
      <span className="h-px w-8 bg-flame/60" aria-hidden />
      {children}
    </div>
  );
}

/**
 * A page section, at least one screen tall (minus the nav) with its content
 * centered vertically: eyebrow, title and lead paragraph, then the content.
 * On large screens the title sits on the left and the lead on the right.
 */
export function Section({
  id,
  eyebrow,
  title,
  lead,
  more,
  children,
  className = "",
}: {
  id: string;
  eyebrow: ReactNode;
  title: ReactNode;
  lead?: ReactNode;
  /** A link to read more, e.g. the relevant docs guide. */
  more?: { href: string; label: string };
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      id={id}
      className={`relative flex min-h-[calc(100svh-3.5rem)] snap-start scroll-mt-14 flex-col justify-center px-4 py-6 sm:px-6 sm:py-8 ${className}`}
    >
      <div className="mx-auto w-full max-w-6xl">
        <Reveal className="grid grid-cols-1 gap-x-12 gap-y-3 lg:grid-cols-2 lg:items-end">
          <div>
            <Eyebrow>{eyebrow}</Eyebrow>
            <h2 className="mt-3 text-[1.75rem]/tight font-bold tracking-tight text-balance sm:text-4xl/tight">
              {title}
            </h2>
          </div>
          {(lead || more) && (
            <div>
              {lead && (
                <p className="text-base text-pretty text-gray-300 sm:text-lg/7">
                  {lead}
                </p>
              )}
              {more && (
                <a
                  href={more.href}
                  className="mt-2 inline-flex items-center gap-2 text-sm text-flame transition hover:text-orange-300 sm:text-base"
                >
                  {more.label}
                  <i
                    className="fa-solid fa-arrow-right text-xs"
                    aria-hidden
                  ></i>
                </a>
              )}
            </div>
          )}
        </Reveal>
        <div className="mt-6 sm:mt-8">{children}</div>
      </div>
    </section>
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
      className={`rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[0.88em] ${color}`}
    >
      {children}
    </code>
  );
}
