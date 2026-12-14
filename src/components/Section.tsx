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
      {/* numbered in page order, e.g. "01. Why torch_brain" (see index.css) */}
      <span className="section-number">{children}</span>
    </div>
  );
}

/**
 * A page section, at least one screen tall (minus the nav): eyebrow, title and
 * lead paragraph (each at full width), then the content.
 *
 * The header and each child are items of one flex column, spaced by a gap that
 * scales with the screen height. On tall screens a child can grow into the
 * spare height (see `useGrowingVisual`); whatever is left stays centered.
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
      className={`relative flex min-h-[calc(100svh-3.5rem)] snap-start scroll-mt-14 flex-col px-4 py-6 sm:px-6 sm:py-[clamp(1.5rem,4svh,2rem)] ${className}`}
    >
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center gap-[clamp(1.25rem,calc(6svh-1rem),3.5rem)]">
        <Reveal className="flex flex-col gap-3">
          <div>
            <Eyebrow>{eyebrow}</Eyebrow>
            <h2 className="mt-3 text-[1.75rem]/tight font-bold tracking-tight text-balance sm:text-4xl/tight">
              {title}
            </h2>
          </div>
          {(lead || more) && (
            <p className="text-base text-pretty text-gray-300 sm:text-lg/7">
              {lead}
              {/* The "read more" link ends the lead, to save a line. */}
              {more && (
                <>
                  {lead && " "}
                  <a
                    href={more.href}
                    className="whitespace-nowrap text-flame transition hover:text-orange-300"
                  >
                    {more.label}
                    <i
                      className="fa-solid fa-arrow-right ml-1.5 text-[0.75em]"
                      aria-hidden
                    ></i>
                  </a>
                </>
              )}
            </p>
          )}
        </Reveal>
        {children}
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
