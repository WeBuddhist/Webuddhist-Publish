"use client";

import { Textarea } from "./ui";

export type JsonParse<T> = { ok: true; value: T } | { ok: false; error: string };

export function parseJson<T = unknown>(text: string): JsonParse<T> {
  try {
    return { ok: true, value: JSON.parse(text) as T };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Invalid JSON" };
  }
}

/** Textarea for structured data (spans, segments, sections), with live JSON validation. */
export function JsonField({
  value,
  onChange,
  rows = 14,
}: {
  value: string;
  onChange: (value: string) => void;
  rows?: number;
}) {
  const parsed = value.trim() ? parseJson(value) : null;
  return (
    <div className="flex flex-col gap-1">
      <Textarea
        spellCheck={false}
        rows={rows}
        className="font-mono text-xs"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {parsed && !parsed.ok && <span className="text-xs text-red-700">JSON error: {parsed.error}</span>}
    </div>
  );
}
