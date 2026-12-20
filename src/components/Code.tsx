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

/** A plain code block: no chrome, on a light gray panel. */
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
      ? "text-[11px] leading-[1.7] sm:text-[12.5px] lg:text-[12px] min-[1400px]:text-[12.5px]"
      : "text-[12px] leading-[1.75] sm:text-[13.5px] lg:text-[13px] min-[1400px]:text-[13.5px]";

  return (
    <pre
      className={`overflow-x-auto rounded-md bg-bg2 px-4 py-3 font-mono max-sm:px-3 max-sm:whitespace-pre-wrap max-sm:[overflow-wrap:break-word] ${text} ${className}`}
    >
      <code>
        {lines.map((tokens, i) => (
          // On phones, long lines wrap with a hanging indent.
          <div key={i} className="max-sm:pl-[4ch] max-sm:-indent-[4ch]">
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
                    {/* Wrap points (phones only wrap): after , ( and =, never inside a name */}
                    {t.kind === "punct" && /^[,(=]$/.test(t.text) && (
                      <wbr className="sm:hidden" />
                    )}
                  </span>
                ))}
          </div>
        ))}
      </code>
    </pre>
  );
}

export default Code;
