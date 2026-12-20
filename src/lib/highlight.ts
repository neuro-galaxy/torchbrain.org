// A tiny syntax highlighter for the short Python and shell snippets on the
// page. It only needs to handle code we write ourselves.

export type TokenKind =
  | "plain"
  | "keyword"
  | "string"
  | "number"
  | "comment"
  | "class"
  | "function"
  | "module"
  | "param"
  | "self"
  | "punct"
  | "prompt"
  | "command"
  | "flag";

export interface Token {
  text: string;
  kind: TokenKind;
}

const KEYWORDS = new Set([
  "from",
  "import",
  "as",
  "def",
  "class",
  "return",
  "for",
  "in",
  "if",
  "else",
  "elif",
  "with",
  "while",
  "lambda",
  "None",
  "True",
  "False",
  "and",
  "or",
  "not",
  "is",
  "pass",
  "yield",
]);

const TOKEN_RE =
  /(#.*$)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(\b\d+(?:\.\d+)?\b)|([A-Za-z_][A-Za-z0-9_]*)|(\s+)|(.)/g;

/** Tokenize a Python snippet, one token list per line. */
export function tokenizePython(code: string): Token[][] {
  let depth = 0; // bracket depth, carried across lines
  return code.split("\n").map((line) => {
    const tokens: Token[] = [];
    let inFrom = false; // between `from` and `import`
    let m: RegExpExecArray | null;
    TOKEN_RE.lastIndex = 0;
    while ((m = TOKEN_RE.exec(line)) !== null) {
      const [text, comment, str, num, word, space] = m;
      if (comment) tokens.push({ text, kind: "comment" });
      else if (str) tokens.push({ text, kind: "string" });
      else if (num) tokens.push({ text, kind: inFrom ? "module" : "number" });
      else if (word) {
        const rest = line.slice(TOKEN_RE.lastIndex);
        let kind: TokenKind = "plain";
        if (KEYWORDS.has(word)) {
          kind = "keyword";
          if (word === "from") inFrom = true;
          if (word === "import") inFrom = false;
        } else if (inFrom) kind = "module";
        else if (word === "self" || word === "cls") kind = "self";
        else if (/^\s*\(/.test(rest))
          kind = /^[A-Z]/.test(word) ? "class" : "function";
        else if (/^[A-Z][a-z0-9]/.test(word)) kind = "class";
        else if (depth > 0 && /^\s*=(?!=)/.test(rest)) kind = "param";
        tokens.push({ text, kind });
      } else if (space) tokens.push({ text, kind: "plain" });
      else {
        if ("([{".includes(text)) depth++;
        if (")]}".includes(text)) depth = Math.max(0, depth - 1);
        tokens.push({
          text,
          kind: inFrom && text === "." ? "module" : "punct",
        });
      }
    }
    return tokens;
  });
}

/** Tokenize shell lines (`$ command --flag arg`). */
export function tokenizeShell(code: string): Token[][] {
  return code.split("\n").map((line) => {
    if (!line.startsWith("$ ")) return [{ text: line, kind: "plain" }];
    const tokens: Token[] = [{ text: "$ ", kind: "prompt" }];
    line
      .slice(2)
      .split(/(\s+)/)
      .forEach((part, i) => {
        if (i === 0) tokens.push({ text: part, kind: "command" });
        else if (/^-/.test(part)) tokens.push({ text: part, kind: "flag" });
        else tokens.push({ text: part, kind: "plain" });
      });
    return tokens;
  });
}

// A near-monochrome scheme: structure through weight and gray, color only for
// torch_brain's data types (the same hues as in the figures).
export const TOKEN_CLASS: Record<TokenKind, string> = {
  plain: "text-ink",
  keyword: "text-ink font-semibold",
  string: "text-[#4a5565]",
  number: "text-ink",
  comment: "text-faint italic",
  class: "text-ink",
  function: "text-ink",
  module: "text-ink",
  param: "text-mute",
  self: "text-mute italic",
  punct: "text-mute",
  prompt: "text-faint select-none",
  command: "text-ink font-semibold",
  flag: "text-mute",
};

// torch_brain's data types, colored as in the figures.
export const TYPE_CLASS: Record<string, string> = {
  Data: "text-ink font-semibold",
  IrregularTimeSeries: "text-irregular-ink",
  RegularTimeSeries: "text-regular-ink",
  Interval: "text-interval-ink",
  ArrayDict: "text-arraydict-ink",
};
