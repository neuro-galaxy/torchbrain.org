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

/** A page section: eyebrow, title and lead paragraph, then the content. */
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
      data-snap
      className={`relative scroll-mt-14 px-4 py-20 sm:px-6 sm:py-28 ${className}`}
    >
      <div className="mx-auto max-w-6xl">
        <Reveal>
          <Eyebrow>{eyebrow}</Eyebrow>
          <h2 className="mt-4 text-3xl font-bold tracking-tight text-balance sm:text-4xl md:text-5xl md:leading-[1.1]">
            {title}
          </h2>
          {lead && (
            <p className="mt-5 max-w-3xl text-base text-pretty text-gray-300 sm:text-lg/8">
              {lead}
            </p>
          )}
          {more && (
            <a
              href={more.href}
              className="mt-4 inline-flex items-center gap-2 text-sm text-flame transition hover:text-orange-300 sm:text-base"
            >
              {more.label}
              <i className="fa-solid fa-arrow-right text-xs" aria-hidden></i>
            </a>
          )}
        </Reveal>
        <div className="mt-10 sm:mt-14">{children}</div>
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
