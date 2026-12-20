import { useMemo, type ReactNode } from "react";
import {
  TOKEN_CLASS,
  TYPE_CLASS,
  tokenizePython,
  tokenizeShell,
} from "../lib/highlight";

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

/** A code listing, typeset like one in a paper. */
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
      <div className="overflow-hidden rounded-md border border-rule bg-wash">
        {file && (
          <div className="border-b border-rule px-4 py-2 font-mono text-[12px] text-mute">
            {file}
          </div>
        )}
        <pre
          className={`code-scroll overflow-x-auto py-3 font-mono text-[12.5px] leading-[1.7] ${preClassName}`}
        >
          <code className="block min-w-max">
            {lines.map((tokens, i) => (
              <div
                key={i}
                className={`border-l-2 pr-5 pl-[14px] transition-[background-color,border-color,opacity] duration-300 ${
                  i === activeLine
                    ? "border-ink bg-[#fbeebf]"
                    : "border-transparent"
                } ${focus && !focus.has(i) ? "opacity-40" : ""}`}
              >
                {tokens.length === 0
                  ? " "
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
