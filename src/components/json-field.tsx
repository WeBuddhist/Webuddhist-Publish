"use client";

import { errorText } from "@/lib/api";
import { Textarea } from "./ui";

/** The value of the JSON, or what is wrong with it. */
export function parseJson<T>(text: string): { value?: T; error?: string } {
  try {
    return { value: JSON.parse(text) };
  } catch (err) {
    return { error: errorText(err) };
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
  const { error } = value.trim() ? parseJson(value) : {};
  return (
    <div className="flex flex-col gap-1">
      <Textarea
        spellCheck={false}
        rows={rows}
        className="font-mono text-xs"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {error && <span className="text-xs text-red-700">JSON error: {error}</span>}
    </div>
  );
}
