import type { ReactNode } from "react";
import { ArrowIcon } from "./Icons";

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

/** A "Read the ... guide" link that closes a section's text. */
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
      className={`group inline-flex items-center gap-1.5 text-[15px] font-medium text-accent ${className}`}
    >
      {children}
      <ArrowIcon className="size-3.5 transition-transform group-hover:translate-x-0.5" />
    </a>
  );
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
    <div className={`mx-auto w-full max-w-[1200px] px-4 sm:px-8 ${className}`}>
      {children}
    </div>
  );
}

/** The small, serious label above a headline. */
export function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="text-[15px] font-medium text-mute">{children}</p>;
}

/** A section headline: one plain sentence, set large. */
export function Headline({
  children,
  size = "md",
  className = "",
}: {
  children: ReactNode;
  size?: "md" | "lg";
  className?: string;
}) {
  return (
    <h2
      className={`mt-3 font-semibold text-balance ${
        size === "lg"
          ? "text-[34px] leading-[1.05] tracking-[-0.03em] sm:text-[56px] sm:leading-[1.02]"
          : "text-[32px] leading-[1.08] tracking-[-0.028em] sm:text-[46px] sm:leading-[1.04]"
      } ${className}`}
    >
      {children}
    </h2>
  );
}

/** Body copy under a headline: short, and set large. */
export function Lead({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`space-y-3 text-[17px] leading-[1.6] text-[#2b2f36] sm:text-[19px] sm:leading-[1.58] ${className}`}
    >
      {children}
    </div>
  );
}

/** A screen of the page. Sections are separated by space, not rules. */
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
    <section id={id} className={`scroll-mt-14 py-14 sm:py-[68px] ${className}`}>
      <Container>{children}</Container>
    </section>
  );
}

/** A figure, with an optional one-line plain caption. */
export function Figure({
  caption,
  children,
  className = "",
}: {
  caption?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <figure className={className}>
      {children}
      {caption && (
        <figcaption className="mt-3 max-w-[96ch] text-[13.5px] leading-[1.55] text-mute">
          {caption}
        </figcaption>
      )}
    </figure>
  );
}
