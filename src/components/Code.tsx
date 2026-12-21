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
  /** One step smaller type, for code beside a wide figure. */
  small?: boolean;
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
  small = false,
}: CodeProps) {
  const lines = useMemo(
    () => (lang === "python" ? tokenizePython(code) : tokenizeShell(code)),
    [code, lang],
  );

  return (
    <div
      className={`min-w-0 overflow-hidden rounded-[10px] border-[1.5px] border-ink bg-box ${className}`}
    >
      {title && (
        <div className="border-b-[1.5px] border-ink px-4 py-1.5 font-mono text-[11px] font-bold text-ink">
          {title}
        </div>
      )}
      <pre
        className={`overflow-x-auto px-4 py-3 font-mono text-[10px] leading-[16px] whitespace-pre-wrap sm:whitespace-pre ${small ? "sm:text-[11px] sm:leading-[18px]" : "sm:text-[11.5px] sm:leading-[19px] tall:text-[12px] tall:leading-[20px]"} ${preClassName}`}
      >
        <code>
          {lines.map((tokens, i) => (
            <div
              key={i}
              className={`-mx-4 border-l-2 px-[14px] max-sm:pl-[calc(14px+6ch)] max-sm:-indent-[6ch] transition-[background-color,border-color,opacity] duration-300 ${
                i === activeLine ? "border-ink bg-mark" : "border-transparent"
              } ${dimFrom !== null && i >= dimFrom ? "opacity-40" : ""}`}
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
                        } whitespace-pre ${marks?.includes(t.text) ? "rounded-[2px] bg-mark font-semibold" : ""}`}
                      >
                        {t.text}
                      </span>
                      {/* On phones, long lines may wrap only after these. */}
                      {t.kind === "punct" && ",(".includes(t.text) && <wbr />}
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
