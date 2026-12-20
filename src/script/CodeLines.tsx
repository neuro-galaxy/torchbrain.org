import { Fragment, type Ref } from "react";
import { tokenizePython, tokenizeShell, type Token } from "../lib/highlight";
import { PY_LINES, SHELL, TB_NAMES, type Ranges } from "./script";

// Token kinds from the tiny highlighter, mapped to a restrained palette:
// keywords and punctuation recede, torch_brain names stand out.
function tokenClass(t: Token): string {
  if (TB_NAMES.has(t.text)) return "tk-tb";
  switch (t.kind) {
    case "keyword":
      return "tk-kw";
    case "punct":
      return "tk-punct";
    case "string":
    case "number":
      return "tk-str";
    case "comment":
      return "tk-com";
    case "param":
      return "tk-param";
    case "prompt":
      return "tk-prompt";
    case "command":
      return "tk-tb";
    case "flag":
      return "tk-param";
    default:
      return "tk-plain";
  }
}

const PY_TOKENS = tokenizePython(PY_LINES.join("\n"));
const SHELL_TOKENS = tokenizeShell(SHELL.join("\n"));

function LineCode({ tokens }: { tokens: Token[] }) {
  return (
    <span className="ln-code">
      {tokens.map((t, i) => (
        <span key={i} className={tokenClass(t)}>
          {t.text}
        </span>
      ))}
      {tokens.length === 0 && " "}
    </span>
  );
}

/** One line of the script, with a gutter rule and a line number. */
function Line({
  no,
  tokens,
  lineRef,
  dataKey,
}: {
  no: string;
  tokens: Token[];
  lineRef?: Ref<HTMLDivElement>;
  dataKey: string;
}) {
  return (
    <div className="ln" data-line={dataKey} ref={lineRef}>
      <span className="ln-rule" aria-hidden />
      <span className="ln-no" aria-hidden>
        {no}
      </span>
      <LineCode tokens={tokens} />
    </div>
  );
}

/** The whole script, as pinned beside the stations on wide screens. */
export function FullScript({
  registerLine,
}: {
  registerLine: (key: string, el: HTMLDivElement | null) => void;
}) {
  return (
    <div className="code">
      <div className="code-file">shell</div>
      {SHELL_TOKENS.map((tokens, i) => (
        <Line
          key={`s${i + 1}`}
          no="$"
          tokens={tokens.slice(1)}
          dataKey={`s${i + 1}`}
          lineRef={(el) => registerLine(`s${i + 1}`, el)}
        />
      ))}
      <div className="code-file code-file-py">train.py</div>
      {PY_TOKENS.map((tokens, i) => (
        <Line
          key={i + 1}
          no={String(i + 1)}
          tokens={tokens}
          dataKey={String(i + 1)}
          lineRef={(el) => registerLine(String(i + 1), el)}
        />
      ))}
    </div>
  );
}

/** Just a station's own lines, for narrow screens. */
export function ScriptExcerpt({ shell, py }: { shell?: boolean; py: Ranges }) {
  return (
    <div className="code code-excerpt">
      {shell ? (
        SHELL_TOKENS.map((tokens, i) => (
          <Line key={i} no="$" tokens={tokens.slice(1)} dataKey={`s${i}`} />
        ))
      ) : (
        <>
          {py.map(([a, b], k) => (
            <Fragment key={k}>
              {k > 0 && b !== a - 1 && py[k - 1][1] !== a - 1 && (
                <div className="ln ln-gap" aria-hidden>
                  <span className="ln-rule" />
                  <span className="ln-no">⋮</span>
                  <span className="ln-code" />
                </div>
              )}
              {PY_TOKENS.slice(a - 1, b).map((tokens, i) => (
                <Line
                  key={a + i}
                  no={String(a + i)}
                  tokens={tokens}
                  dataKey={String(a + i)}
                />
              ))}
            </Fragment>
          ))}
        </>
      )}
    </div>
  );
}
