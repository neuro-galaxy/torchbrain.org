import { useMemo, type ReactNode } from "react";
import {
  TOKEN_CLASS,
  TYPE_CLASS,
  tokenizePython,
  tokenizeShell,
} from "../lib/highlight";

interface CodeProps {
  code: string;
  lang?: "python" | "shell";
  /** Shown in the panel's title bar, e.g. a file name. */
  title?: ReactNode;
  /** Highlighted line (0-indexed). */
  activeLine?: number | null;
  /** Lines from this index on are dimmed. */
  dimFrom?: number | null;
  /** Extra content appended to a line, by line index. */
  annotations?: Record<number, ReactNode>;
  className?: string;
  /** Extra classes for the <pre>. */
  preClassName?: string;
}

/** A code panel with lightweight syntax highlighting. */
function Code({
  code,
  lang = "python",
  title,
  activeLine = null,
  dimFrom = null,
  annotations,
  className = "",
  preClassName = "",
}: CodeProps) {
  const lines = useMemo(
    () => (lang === "python" ? tokenizePython(code) : tokenizeShell(code)),
    [code, lang],
  );

  return (
    <div
      className={`min-w-0 overflow-hidden rounded-xl border border-white/10 bg-[#121212] shadow-[0_20px_60px_-30px_rgba(0,0,0,0.8)] ${className}`}
    >
      {title && (
        <div className="flex items-center gap-2 border-b border-white/[0.07] bg-white/[0.02] px-4 py-2 font-mono text-xs text-gray-400">
          <span className="flex gap-1.5" aria-hidden>
            <span className="size-2.5 rounded-full bg-white/10" />
            <span className="size-2.5 rounded-full bg-white/10" />
            <span className="size-2.5 rounded-full bg-white/10" />
          </span>
          <span className="ml-2 truncate">{title}</span>
        </div>
      )}
      <pre
        className={`overflow-x-auto px-4 py-3 font-mono text-[12px] leading-6 sm:text-[13px] ${preClassName}`}
      >
        <code>
          {lines.map((tokens, i) => (
            <div
              key={i}
              className={`-mx-2 rounded px-2 transition-[background-color,opacity] duration-300 ${
                i === activeLine ? "bg-white/[0.08]" : ""
              } ${dimFrom !== null && i >= dimFrom ? "opacity-30" : ""}`}
            >
              {tokens.length === 0
                ? " "
                : tokens.map((t, j) => (
                    <span
                      key={j}
                      className={
                        (t.kind === "class" || t.kind === "plain") &&
                        TYPE_CLASS[t.text]
                          ? TYPE_CLASS[t.text]
                          : TOKEN_CLASS[t.kind]
                      }
                    >
                      {t.text}
                    </span>
                  ))}
              {annotations?.[i]}
            </div>
          ))}
        </code>
      </pre>
    </div>
  );
}

export default Code;
