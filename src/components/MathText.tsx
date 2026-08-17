import "katex/dist/katex.min.css";
import katex from "katex";
import { useMemo } from "react";

interface MathTextProps {
  children?: string | null;
  className?: string;
  as?: keyof React.JSX.IntrinsicElements;
}

/**
 * Renders text containing inline ($...$ or \(...\)) and block ($$...$$ or \[...\])
 * LaTeX expressions using KaTeX. Plain text segments are preserved as-is.
 */
export function MathText({ children, className, as: Tag = "span" }: MathTextProps) {
  const html = useMemo(() => renderMathToHtml(children ?? ""), [children]);
  return (
    <Tag
      className={className}
      // KaTeX output is sanitized HTML produced by the library itself.
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

function escapeHtml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function renderKatex(expr: string, displayMode: boolean) {
  // Gemini sometimes over-escapes ("\\frac") — collapse to single backslashes.
  const cleaned = expr.replace(/\\\\(?=[a-zA-Z])/g, "\\");
  try {
    return katex.renderToString(cleaned, {
      displayMode,
      throwOnError: false,
      strict: "ignore",
      output: "html",
    });
  } catch {
    return escapeHtml(expr);
  }
}

// Match $$...$$, \[...\], $...$, \(...\) — non-greedy.
const MATH_REGEX = /\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\$([^$\n]+?)\$|\\\(([\s\S]+?)\\\)/g;

function renderMathToHtml(input: string): string {
  if (!input) return "";
  let out = "";
  let lastIndex = 0;
  let m: RegExpExecArray | null;
  MATH_REGEX.lastIndex = 0;
  while ((m = MATH_REGEX.exec(input)) !== null) {
    const before = input.slice(lastIndex, m.index);
    out += escapeHtml(before);
    const block = m[1] ?? m[2];
    const inline = m[3] ?? m[4];
    if (block !== undefined) {
      out += renderKatex(block.trim(), true);
    } else if (inline !== undefined) {
      out += renderKatex(inline.trim(), false);
    }
    lastIndex = m.index + m[0].length;
  }
  out += escapeHtml(input.slice(lastIndex));
  return out;
}
