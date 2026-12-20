import { useMemo } from "react";
import {
  TOKEN_CLASS,
  TYPE_CLASS,
  tokenizePython,
  tokenizeShell,
} from "../lib/highlight";

interface CodeProps {
  code: string;
  lang?: "python" | "shell";
  className?: string;
  size?: "sm" | "md";
}

/** A plain code block: no chrome, a hairline rule on the left. */
function Code({
  code,
  lang = "python",
  className = "",
  size = "sm",
}: CodeProps) {
  const lines = useMemo(
    () => (lang === "python" ? tokenizePython(code) : tokenizeShell(code)),
    [code, lang],
  );
  const text =
    size === "sm"
      ? "text-[11px] leading-[1.7] sm:text-[12.5px]"
      : "text-[12px] leading-[1.75] sm:text-[13.5px]";

  return (
    <pre
      className={`overflow-x-auto border-l border-hair pl-4 font-mono ${text} ${className}`}
    >
      <code>
        {lines.map((tokens, i) => (
          <div key={i}>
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
  );
}

export default Code;
