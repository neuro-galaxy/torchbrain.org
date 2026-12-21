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
