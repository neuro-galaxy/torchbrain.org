import { Fragment, useMemo, type ReactNode } from "react";
import {
  TOKEN_CLASS,
  TYPE_CLASS,
  tokenizePython,
  tokenizeShell,
} from "../lib/highlight";

interface CodeProps {
  code: string;
  lang?: "python" | "shell";
  /** A quiet label above the code, e.g. a file name. */
  title?: ReactNode;
  /** Highlighted line (0-indexed). */
  activeLine?: number | null;
  /** Lines from this index on are dimmed. */
  dimFrom?: number | null;
  /** Extra content appended to a line, by line index. */
  annotations?: Record<number, ReactNode>;
  /** Tokens (exact text) to mark, e.g. a value that changes. */
  marks?: string[];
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
  marks,
  className = "",
  preClassName = "",
}: CodeProps) {
  const lines = useMemo(
    () => (lang === "python" ? tokenizePython(code) : tokenizeShell(code)),
    [code, lang],
  );

  return (
    <div
      className={`min-w-0 overflow-hidden rounded-lg border border-white/[0.08] bg-panel ${className}`}
    >
      {title && (
        <div className="border-b border-white/[0.06] px-4 py-1.5 font-mono text-[11px] text-gray-500">
          {title}
        </div>
      )}
      <pre
        className={`overflow-x-auto px-4 py-3 font-mono text-[10px] leading-[16px] whitespace-pre-wrap sm:text-[11.5px] sm:leading-[19px] sm:whitespace-pre tall:text-[12px] tall:leading-[20px] ${preClassName}`}
      >
        <code>
          {lines.map((tokens, i) => (
            <div
              key={i}
              className={`-mx-2 rounded-[3px] px-2 max-sm:pl-[calc(0.5rem+6ch)] max-sm:-indent-[6ch] transition-[background-color,opacity] duration-300 ${
                i === activeLine ? "bg-white/[0.07]" : ""
              } ${dimFrom !== null && i >= dimFrom ? "opacity-35" : ""}`}
            >
              {tokens.length === 0
                ? " "
                : tokens.map((t, j) => (
                    <Fragment key={j}>
                      <span
                        className={`${
                          (t.kind === "class" || t.kind === "plain") &&
                          TYPE_CLASS[t.text]
                            ? TYPE_CLASS[t.text]
                            : TOKEN_CLASS[t.kind]
                        } ${marks?.includes(t.text) ? "rounded-[2px] bg-white/[0.1] text-white" : ""}`}
                      >
                        {t.text}
                      </span>
                      {/* On phones, long lines may wrap only after these. */}
                      {t.kind === "punct" && ",(=".includes(t.text) && <wbr />}
                    </Fragment>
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
