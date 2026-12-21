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

/** A link to read more: accent text and a small arrow, underlined on hover. */
export function ArrowLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      className="group inline-flex items-center gap-1.5 text-[15.5px] font-medium text-accent decoration-1 underline-offset-[3px] hover:underline"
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
    <div className={`mx-auto w-full max-w-[1200px] px-5 sm:px-8 ${className}`}>
      {children}
    </div>
  );
}
