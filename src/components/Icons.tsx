// A few inline icons (instead of an icon font).

type IconProps = { className?: string };

export function GitHubIcon({ className = "size-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="currentColor"
      aria-hidden
      className={className}
    >
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}

export function DocsIcon({ className = "size-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinejoin="round"
      aria-hidden
      className={className}
    >
      <path d="M2.5 2.5h4A1.5 1.5 0 0 1 8 4v9.5a1 1 0 0 0-1-1H2.5zM13.5 2.5h-4A1.5 1.5 0 0 0 8 4v9.5a1 1 0 0 1 1-1h4.5z" />
    </svg>
  );
}

export function DiscordIcon({ className = "size-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="currentColor"
      aria-hidden
      className={className}
    >
      <path d="M13.55 3.02A13.2 13.2 0 0 0 10.3 2a.05.05 0 0 0-.05.02c-.14.25-.3.58-.4.84a12.2 12.2 0 0 0-3.68 0 8.4 8.4 0 0 0-.41-.84.05.05 0 0 0-.05-.02c-1.14.2-2.23.54-3.25 1.01a.05.05 0 0 0-.02.02C.37 6.13-.2 9.16.08 12.15c0 .01.01.03.02.04a13.3 13.3 0 0 0 4 2.02.05.05 0 0 0 .06-.02c.31-.42.58-.86.82-1.33a.05.05 0 0 0-.03-.07 8.7 8.7 0 0 1-1.25-.6.05.05 0 0 1 0-.08l.25-.19a.05.05 0 0 1 .05-.01 9.5 9.5 0 0 0 8.06 0 .05.05 0 0 1 .05 0l.25.2a.05.05 0 0 1 0 .08c-.4.23-.82.43-1.25.6a.05.05 0 0 0-.03.06c.24.47.52.91.82 1.33a.05.05 0 0 0 .06.02 13.2 13.2 0 0 0 4-2.02.05.05 0 0 0 .02-.04c.33-3.46-.56-6.46-2.36-9.12a.04.04 0 0 0-.02-.02ZM5.35 10.33c-.79 0-1.44-.73-1.44-1.62 0-.89.64-1.62 1.44-1.62.81 0 1.45.73 1.44 1.62 0 .9-.64 1.62-1.44 1.62Zm5.32 0c-.79 0-1.44-.73-1.44-1.62 0-.89.64-1.62 1.44-1.62.81 0 1.45.73 1.44 1.62 0 .9-.63 1.62-1.44 1.62Z" />
    </svg>
  );
}

export function ArrowRightIcon({ className = "size-3.5" }: IconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={className}
    >
      <path d="M3 8h10M9 4l4 4-4 4" />
    </svg>
  );
}

export function ChevronDownIcon({ className = "size-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={className}
    >
      <path d="m4 6 4 4 4-4" />
    </svg>
  );
}

export function CopyIcon({ className = "size-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinejoin="round"
      aria-hidden
      className={className}
    >
      <rect x="5.5" y="5.5" width="8" height="8" rx="1.5" />
      <path d="M10.5 3.5v-.5a1 1 0 0 0-1-1h-6a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h.5" />
    </svg>
  );
}

export function CheckIcon({ className = "size-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={className}
    >
      <path d="m3.5 8.5 3 3 6-7" />
    </svg>
  );
}
