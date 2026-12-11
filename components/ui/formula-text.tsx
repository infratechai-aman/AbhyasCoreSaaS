"use client";

import React, { useMemo } from "react";
import katex from "katex";

interface FormulaTextProps {
  text?: string | null;
  className?: string;
}

type Segment =
  | { type: "text"; content: string }
  | { type: "math"; content: string; displayMode: boolean };

const MATH_TOKEN_REGEX =
  /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$[^$\n]+?\$)/g;

function splitMathSegments(input: string): Segment[] {
  const segments: Segment[] = [];
  let lastIndex = 0;

  input.replace(MATH_TOKEN_REGEX, (match, _g1, offset: number) => {
    if (offset > lastIndex) {
      segments.push({ type: "text", content: input.slice(lastIndex, offset) });
    }
    if (match.startsWith("$$") && match.endsWith("$$")) {
      segments.push({
        type: "math",
        content: match.slice(2, -2).trim(),
        displayMode: true,
      });
    } else if (match.startsWith("\\[") && match.endsWith("\\]")) {
      segments.push({
        type: "math",
        content: match.slice(2, -2).trim(),
        displayMode: true,
      });
    } else if (match.startsWith("\\(") && match.endsWith("\\)")) {
      segments.push({
        type: "math",
        content: match.slice(2, -2).trim(),
        displayMode: false,
      });
    } else {
      segments.push({
        type: "math",
        content: match.slice(1, -1).trim(),
        displayMode: false,
      });
    }
    lastIndex = offset + match.length;
    return match;
  });

  if (lastIndex < input.length) {
    segments.push({ type: "text", content: input.slice(lastIndex) });
  }
  return segments;
}

/** Strips KaTeX delimiters/commands so users can search plain keywords like "2g" or "H2SO4". */
export function stripLatexForSearch(raw: string): string {
  return raw
    .replace(/\\(frac|sqrt|mathrm|text|mathbf|left|right|xrightarrow|longrightarrow|rightleftharpoons)/g, " ")
    .replace(/[$\\{}^_]/g, "");
}

/**
 * Renders mixed UI text and NCERT-style KaTeX equations (`$...$`, `$$...$$`, `\(...\)`).
 */
export function FormulaText({ text, className = "" }: FormulaTextProps) {
  const rendered = useMemo(() => {
    if (!text) return [];
    const segs = splitMathSegments(text);
    return segs.map((seg, i) => {
      if (seg.type === "text") {
        return { key: i, html: null, text: seg.content, displayMode: false };
      }
      try {
        const html = katex.renderToString(seg.content, {
          displayMode: seg.displayMode,
          throwOnError: false,
          strict: false,
          output: "html",
        });
        return { key: i, html, text: seg.content, displayMode: seg.displayMode };
      } catch {
        return { key: i, html: null, text: seg.content, displayMode: false };
      }
    });
  }, [text]);

  if (!text) return null;

  return (
    <span className={`font-sans tracking-normal whitespace-pre-line ${className}`}>
      {rendered.map((item) =>
        item.html ? (
          <span
            key={item.key}
            className={item.displayMode ? "block my-1" : "inline align-baseline"}
            dangerouslySetInnerHTML={{ __html: item.html }}
          />
        ) : (
          <React.Fragment key={item.key}>{item.text}</React.Fragment>
        )
      )}
    </span>
  );
}
