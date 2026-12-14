"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import katex from "katex";

/**
 * Renders notes inline markup:
 *   **bold**  ==highlight==  __underline__  $math$  $$display math$$
 * Markup is never parsed inside math.
 */

const MATH = /(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g;
const MARK = /(\*\*|==|__)/g;

type Style = { bold: boolean; hl: boolean; ul: boolean };
type Piece =
  | { kind: "text"; text: string; style: Style }
  | { kind: "math"; tex: string; display: boolean; style: Style };

function parse(input: string): Piece[] {
  const out: Piece[] = [];
  const style: Style = { bold: false, hl: false, ul: false };
  const parts = input.split(MATH);
  for (const part of parts) {
    if (!part) continue;
    if (part.startsWith("$$") && part.endsWith("$$") && part.length > 4) {
      out.push({ kind: "math", tex: part.slice(2, -2).trim(), display: true, style: { ...style } });
      continue;
    }
    if (part.startsWith("$") && part.endsWith("$") && part.length > 2) {
      out.push({ kind: "math", tex: part.slice(1, -1).trim(), display: false, style: { ...style } });
      continue;
    }
    for (const tok of part.split(MARK)) {
      if (!tok) continue;
      if (tok === "**") style.bold = !style.bold;
      else if (tok === "==") style.hl = !style.hl;
      else if (tok === "__") style.ul = !style.ul;
      else out.push({ kind: "text", text: tok, style: { ...style } });
    }
  }
  return out;
}

function renderMath(tex: string, display: boolean) {
  try {
    return katex.renderToString(tex, { displayMode: display, throwOnError: false, strict: false });
  } catch {
    return tex;
  }
}

function wrap(node: React.ReactNode, s: Style, key: number) {
  let n = node;
  if (s.ul) n = <span className="notes-ul">{n}</span>;
  if (s.hl) n = <mark className="notes-hl">{n}</mark>;
  if (s.bold) n = <strong className="font-semibold text-slate-900">{n}</strong>;
  return <React.Fragment key={key}>{n}</React.Fragment>;
}

export function RichText({ text, className }: { text: string; className?: string }) {
  const pieces = useMemo(() => parse(text), [text]);
  return (
    <span className={className}>
      {pieces.map((p, i) =>
        p.kind === "text"
          ? wrap(p.text, p.style, i)
          : wrap(
              <span
                className={p.display ? "block my-3 overflow-x-auto overflow-y-hidden" : undefined}
                dangerouslySetInnerHTML={{ __html: renderMath(p.tex, p.display) }}
              />,
              p.style,
              i
            )
      )}
    </span>
  );
}

/** Display maths. With `fit`, a formula wider than its box is scaled down (to 72% at most) so phones need no sideways scroll. */
export function MathBlock({ tex, className, fit }: { tex: string; className?: string; fit?: boolean }) {
  const html = useMemo(() => renderMath(prepareDisplay(tex), true), [tex]);
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const box = ref.current;
    if (!fit || !box) return;
    const measure = () => {
      const inner = box.querySelector<HTMLElement>(".katex-display > .katex") ?? box.querySelector<HTMLElement>(".katex");
      if (!inner) return;
      // width the formula would need at scale 1 (the current scale is already applied to it)
      const cur = parseFloat(box.style.fontSize) || 1;
      const need = inner.scrollWidth / cur, have = box.clientWidth - 2;
      const next = need > have ? Math.max(0.72, Math.floor((have / need) * 1000) / 1000) : 1;
      setScale((s) => (Math.abs(s - next) > 0.005 ? next : s));
    };
    measure();
    let w = box.clientWidth;
    const ro = new ResizeObserver(() => {
      if (box.clientWidth !== w) { w = box.clientWidth; measure(); }
    });
    ro.observe(box);
    return () => ro.disconnect();
  }, [html, fit]);
  return (
    <div
      ref={ref}
      className={className}
      style={scale < 1 ? { fontSize: `${scale}em` } : undefined}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

/**
 * Formulas written side by side with \qquad / \quad at the top level are put on separate lines,
 * so they fit a phone. (Inside braces or environments they are left alone.)
 */
export function prepareDisplay(tex: string): string {
  if (/\\begin\{/.test(tex)) return tex;
  const parts: string[] = [];
  let depth = 0, start = 0;
  const re = /\\qquad|\\quad|\\left(?![a-zA-Z])|\\right(?![a-zA-Z])|\\[{}]|[{}]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(tex))) {
    if (m[0] === "{" || m[0] === "\\left") depth++;
    else if (m[0] === "}" || m[0] === "\\right") depth--;
    else if (m[0] === "\\{" || m[0] === "\\}") continue;
    else if (depth === 0) { parts.push(tex.slice(start, m.index)); start = m.index + m[0].length; }
  }
  parts.push(tex.slice(start));
  const lines = parts.map((p) => p.trim()).filter(Boolean);
  // keep short "\quad (condition)" tails on the same line as their formula
  const merged: string[] = [];
  for (const l of lines) {
    if (merged.length && /^(\\text\{\s*\(|\(|\\text\{\s*(for|if|when|where)\b)/.test(l) && l.length < 40) merged[merged.length - 1] += " \\quad " + l;
    else merged.push(l);
  }
  return merged.length > 1 ? `\\begin{gathered}${merged.join(" \\\\ ")}\\end{gathered}` : tex;
}

/** Plain text, for search and flashcard previews. */
export function stripMarkup(s: string) {
  return s.replace(/\*\*|==|__/g, "").replace(/\$\$?([^$]+)\$\$?/g, "$1");
}
