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

export const TOKEN_CLASS: Record<TokenKind, string> = {
  plain: "text-gray-100",
  keyword: "text-pink-400",
  string: "text-amber-200",
  number: "text-orange-300",
  comment: "text-gray-500 italic",
  class: "text-sky-300",
  function: "text-blue-300",
  module: "text-orange-400",
  param: "text-violet-300",
  self: "text-violet-300 italic",
  punct: "text-gray-400",
  prompt: "text-gray-500 select-none",
  command: "text-emerald-300",
  flag: "text-sky-300",
};

// Colors for torch_brain's data types, used consistently across the page.
export const TYPE_CLASS: Record<string, string> = {
  Data: "text-data",
  IrregularTimeSeries: "text-irregular",
  RegularTimeSeries: "text-regular",
  Interval: "text-interval",
};
