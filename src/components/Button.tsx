import type { ReactNode } from "react";

// Buttons drawn like the figures' boxes: a firm dark outline, rounded
// corners and a flat fill. Flame orange only for the one primary action.
export const BTN =
  "inline-flex h-11 items-center justify-center rounded-[10px] border-2 border-ink px-4 text-[14.5px] font-semibold transition-colors";

export function Button({
  href,
  primary = false,
  children,
  className = "",
}: {
  href: string;
  primary?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <a
      href={href}
      className={`${BTN} ${
        primary
          ? "bg-accent text-white hover:bg-accent-deep"
          : "bg-white text-ink hover:bg-wash"
      } ${className}`}
    >
      {children}
    </a>
  );
}
