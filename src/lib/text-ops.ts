import type { components } from "./library/schema";

type S = components["schemas"];
export type Span = S["Span"];
export type ContentOperation = S["ContentOperation"];

// The library counts positions in Unicode code points (Python string indices).
// JavaScript strings count UTF-16 units, which differ for characters outside the
// Basic Multilingual Plane (rare CJK characters, emoji). Everything here works
// on code points so positions match the library.

/** Number of code points in a string. */
export function cpLength(text: string): number {
  return Array.from(text).length;
}

/** Substring by code point positions. */
export function cpSlice(text: string, start: number, end?: number): string {
  return Array.from(text).slice(start, end).join("");
}

/**
 * The single content operation that turns `before` into `after`: everything
 * between the common start and the common end is replaced. Returns null when
 * nothing changed.
 */
export function diffOperation(before: string, after: string): ContentOperation | null {
  const a = Array.from(before);
  const b = Array.from(after);
  let prefix = 0;
  while (prefix < a.length && prefix < b.length && a[prefix] === b[prefix]) prefix++;
  let suffix = 0;
  while (
    suffix < a.length - prefix &&
    suffix < b.length - prefix &&
    a[a.length - 1 - suffix] === b[b.length - 1 - suffix]
  ) {
    suffix++;
  }
  const start = prefix;
  const end = a.length - suffix;
  const text = b.slice(prefix, b.length - suffix).join("");

  if (start === end && !text) return null;
  if (start === end) return { type: "insert", position: start, text };
  if (!text) return { type: "delete", start, end };
  return { type: "replace", start, end, text };
}

export function describeOperation(op: ContentOperation): string {
  switch (op.type) {
    case "insert":
      return `Insert ${cpLength(op.text)} characters at position ${op.position}`;
    case "delete":
      return `Delete characters ${op.start}–${op.end} (${op.end - op.start})`;
    case "replace":
      return `Replace characters ${op.start}–${op.end} (${op.end - op.start}) with ${cpLength(op.text)} characters`;
  }
}

/** Spans of every line, each including its line break, covering the whole text. */
export function lineSpans(content: string): { span: Span; blank: boolean }[] {
  const lines: { span: Span; blank: boolean }[] = [];
  let start = 0;
  let pos = 0;
  let current = "";
  for (const ch of content) {
    pos++;
    current += ch;
    if (ch === "\n") {
      lines.push({ span: { start, end: pos }, blank: current.trim() === "" });
      start = pos;
      current = "";
    }
  }
  if (pos > start) lines.push({ span: { start, end: pos }, blank: current.trim() === "" });
  return lines;
}

export type SegmentMode = "line" | "paragraph";

/**
 * Segments covering the whole content, with no gaps (as the library requires):
 * one per non-blank line, or one per paragraph (lines separated by blank lines).
 * Blank lines are attached to the segment before them.
 */
export function generateSegments(content: string, mode: SegmentMode): S["SegmentInput"][] {
  const groups: { lines: Span[]; hasText: boolean }[] = [];
  let previousBlank = false;
  for (const line of lineSpans(content)) {
    const last = groups.at(-1);
    const startNew = !line.blank && last?.hasText && (mode === "line" || previousBlank);
    if (!last || startNew) {
      groups.push({ lines: [line.span], hasText: !line.blank });
    } else {
      last.lines.push(line.span);
      last.hasText ||= !line.blank;
    }
    previousBlank = line.blank;
  }
  return groups.map((g) => ({ lines: g.lines, type: "paragraph" }));
}

/** One volume with one page holding every line: the simplest valid pagination. */
export function singlePagePagination(content: string, reference: string): S["PaginationInput"] {
  return {
    volumes: [{ pages: [{ reference, lines: lineSpans(content).map((l) => l.span) }] }],
  };
}

/** Converts a JavaScript (UTF-16) string index, e.g. a textarea selection, to a code point position. */
export function utf16ToCp(text: string, index: number): number {
  return cpLength(text.slice(0, index));
}
