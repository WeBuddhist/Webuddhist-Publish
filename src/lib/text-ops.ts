import { diffArrays } from "diff";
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

// A word with the space or tsheg after it, a punctuation mark, or a Chinese character.
const WORDS = /[^\s\p{P}\p{Script=Han}]+[ \u0f0b]?|[^]/gu;

// Comparing two texts that have little in common would take very long.
const MAX_CHANGED_WORDS = 2000;

/**
 * The content operations that turn `before` into `after`, one for each place that changed.
 *
 * The library removes segments and annotations when one operation replaces the text of several at once, so the text
 * between two changes must not be a part of an operation. The last place comes first, because an operation moves the
 * positions of everything after it.
 */
export function contentOperations(before: string, after: string): ContentOperation[] {
  const words = (text: string): string[] => text.match(WORDS) ?? [];
  const changes = diffArrays(words(before), words(after), { maxEditLength: MAX_CHANGED_WORDS });
  if (!changes) return replaceOperation(0, before, after);

  const operations: ContentOperation[] = [];
  let position = 0;
  let removed = "";
  let added = "";
  const finishPlace = () => {
    operations.unshift(...replaceOperation(position, removed, added));
    position += cpLength(removed);
    removed = "";
    added = "";
  };
  for (const change of changes) {
    const text = change.value.join("");
    if (change.added) added += text;
    else if (change.removed) removed += text;
    else {
      finishPlace();
      position += cpLength(text);
    }
  }
  finishPlace();
  return operations;
}

/** Replaces `before`, which starts at `position`, without the characters that stay the same at both ends. */
function replaceOperation(position: number, before: string, after: string): ContentOperation[] {
  const a = Array.from(before);
  const b = Array.from(after);
  const shortest = Math.min(a.length, b.length);
  let prefix = 0;
  while (prefix < shortest && a[prefix] === b[prefix]) prefix++;
  let suffix = 0;
  while (suffix < shortest - prefix && a[a.length - 1 - suffix] === b[b.length - 1 - suffix]) suffix++;

  const start = position + prefix;
  const end = position + a.length - suffix;
  const text = b.slice(prefix, b.length - suffix).join("");
  if (start === end) return text ? [{ type: "insert", position: start, text }] : [];
  return [text ? { type: "replace", start, end, text } : { type: "delete", start, end }];
}

/** The text after one operation. */
export function applyOperation(text: string, operation: ContentOperation): string {
  const { start, end } =
    operation.type === "insert" ? { start: operation.position, end: operation.position } : operation;
  return cpSlice(text, 0, start) + (operation.type === "delete" ? "" : operation.text) + cpSlice(text, end);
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
 * Blank lines are attached to the segment before them. The references number the segments from 1, because alignments
 * need them.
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
  return groups.map((g, i) => ({ reference: String(i + 1), lines: g.lines, type: "paragraph" }));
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
