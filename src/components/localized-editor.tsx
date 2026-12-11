"use client";

import { useState } from "react";
import { useLanguages } from "@/lib/queries";
import { cleanLocalized, type Localized } from "@/lib/localized";
import { Button, Input, Select, Textarea } from "./ui";

type Row = { id: number; lang: string; value: string };

let nextRowId = 0;
const newRow = (lang = "", value = ""): Row => ({ id: nextRowId++, lang, value });

function toRows(value: Localized | null | undefined): Row[] {
  const rows = Object.entries(value ?? {}).map(([lang, v]) => newRow(lang, v));
  return rows.length ? rows : [newRow()];
}

/**
 * Edits a language → text map (titles, names, descriptions); one row per language.
 * Uncontrolled: `defaultValue` sets the starting rows, and `onChange` receives the
 * cleaned map (rows missing a language or text are left out), or null when empty.
 */
export function LocalizedEditor({
  defaultValue,
  onChange,
  multiline,
  placeholder,
}: {
  defaultValue?: Localized | null;
  onChange: (value: Localized | null) => void;
  multiline?: boolean;
  placeholder?: string;
}) {
  const { data: languages } = useLanguages();
  const [rows, setRows] = useState<Row[]>(() => toRows(defaultValue));
  const used = new Set(rows.map((r) => r.lang));

  const commit = (next: Row[]) => {
    setRows(next);
    onChange(cleanLocalized(Object.fromEntries(next.filter((r) => r.lang).map((r) => [r.lang, r.value]))));
  };
  const update = (i: number, patch: Partial<Row>) => commit(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  return (
    <div className="flex flex-col gap-2">
      {rows.map((row, i) => (
        <div key={row.id} className="flex items-start gap-2">
          <Select
            aria-label="Language"
            className="w-40 shrink-0"
            value={row.lang}
            onChange={(e) => update(i, { lang: e.target.value })}
          >
            <option value="">Language…</option>
            {row.lang && !languages?.some((l) => l.code === row.lang) && (
              <option value={row.lang}>{row.lang}</option>
            )}
            {languages?.map((l) => (
              <option key={l.code} value={l.code} disabled={l.code !== row.lang && used.has(l.code)}>
                {l.name} ({l.code})
              </option>
            ))}
          </Select>
          {multiline ? (
            <Textarea
              aria-label="Text"
              className="min-h-16"
              value={row.value}
              placeholder={placeholder}
              onChange={(e) => update(i, { value: e.target.value })}
            />
          ) : (
            <Input
              aria-label="Text"
              value={row.value}
              placeholder={placeholder}
              onChange={(e) => update(i, { value: e.target.value })}
            />
          )}
          <Button
            variant="ghost"
            size="sm"
            className="mt-1"
            aria-label="Remove language"
            onClick={() => commit(rows.filter((_, j) => j !== i))}
          >
            ✕
          </Button>
        </div>
      ))}
      <div>
        <Button size="sm" onClick={() => commit([...rows, newRow()])}>
          + Add language
        </Button>
      </div>
    </div>
  );
}
