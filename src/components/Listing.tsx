import { Fragment, useMemo, type ReactNode } from "react";
import {
  TOKEN_CLASS,
  TYPE_CLASS,
  tokenizePython,
  tokenizeShell,
} from "../lib/highlight";

// Phones wrap long lines only at spaces and after these characters, never in
// the middle of a name.
const BREAK_AFTER = new Set(["(", ",", "=", "."]);

interface ListingProps {
  code: string;
  lang?: "python" | "shell";
  /** File name, shown above the code. */
  file?: string;
  /** Highlighted line (0-indexed). */
  activeLine?: number | null;
  /** Lines in this set are drawn at full strength, others are dimmed. */
  focus?: Set<number> | null;
  className?: string;
  preClassName?: string;
  /** Rendered below, as a numbered caption. */
  caption?: ReactNode;
}

/** A code listing, typeset like one in a paper. On phones, long lines wrap
 * with a hanging indent instead of scrolling sideways. */
function Listing({
  code,
  lang = "python",
  file,
  activeLine = null,
  focus = null,
  className = "",
  preClassName = "",
  caption,
}: ListingProps) {
  const lines = useMemo(
    () => (lang === "python" ? tokenizePython(code) : tokenizeShell(code)),
    [code, lang],
  );

  return (
    <figure className={`min-w-0 ${className}`}>
      <div className="overflow-hidden rounded-[12px] border-2 border-ink bg-[#f8f8f8]">
        {file && (
          <div className="px-4 pt-3 font-mono text-[13px] font-bold text-ink">
            {file}
          </div>
        )}
        <pre
          className={`code-scroll overflow-x-auto py-3.5 font-mono text-[11px] leading-[1.65] sm:text-[12.5px] sm:leading-[1.7] ${preClassName}`}
        >
          <code className="block sm:min-w-max">
            {lines.map((tokens, i) => (
              <div
                key={i}
                className={`border-l-2 pr-4 pl-[calc(14px+3ch)] -indent-[3ch] whitespace-pre-wrap [overflow-wrap:normal] sm:pr-5 sm:pl-[14px] sm:indent-0 sm:whitespace-pre ${
                  i === activeLine
                    ? "border-ink bg-[#fbeebf]"
                    : "border-transparent"
                } ${focus && !focus.has(i) ? "opacity-40" : ""} transition-[background-color,border-color,opacity] duration-300`}
              >
                {tokens.length === 0
                  ? " "
                  : tokens.map((t, j) => (
                      <Fragment key={j}>
                        <span
                          className={
                            (t.kind === "class" || t.kind === "plain") &&
                            TYPE_CLASS[t.text]
                              ? TYPE_CLASS[t.text]
                              : TOKEN_CLASS[t.kind]
                          }
                        >
                          {t.text}
                        </span>
                        {/* Where a wrapped line on a phone may break. */}
                        {BREAK_AFTER.has(t.text) && <wbr />}
                      </Fragment>
                    ))}
              </div>
            ))}
          </code>
        </pre>
      </div>
      {caption && (
        <figcaption className="mt-3 max-w-[64ch] text-[14px] leading-[1.55] text-mute">
          {caption}
        </figcaption>
      )}
    </figure>
  );
}

export default Listing;
