"use client";

import { useState } from "react";
import { useEdition, useTextEditions } from "@/lib/queries";
import { editionLabel } from "./edition-label";
import { TextPicker } from "./pickers";
import { Select } from "./ui";

/**
 * Pick an edition: first find its text, then choose one of the text's editions. Excerpts and transliterations are left
 * out, because the library neither aligns them nor searches in them.
 */
export function EditionPicker({
  value,
  onChange,
  exclude,
}: {
  value: string | null;
  onChange: (id: string | null) => void;
  /** An edition that can't be picked (e.g. the current one). */
  exclude?: string;
}) {
  const current = useEdition(value);
  const [textId, setTextId] = useState<string | null>(null);
  const chosenText = textId ?? current.data?.text_id ?? null;
  const editions = useTextEditions(chosenText);
  const pickable = editions.data?.filter((e) => e.type !== "excerpt" && e.type !== "transliteration");

  return (
    <div className="flex flex-col gap-2">
      <TextPicker
        value={chosenText}
        onChange={(id) => {
          setTextId(id);
          onChange(null);
        }}
      />
      {chosenText && (
        <Select value={value ?? ""} onChange={(e) => onChange(e.target.value || null)} disabled={editions.isPending}>
          <option value="">{editions.isPending ? "Loading editions…" : "Choose an edition…"}</option>
          {pickable?.map((e) => (
            <option key={e.id} value={e.id} disabled={e.id === exclude}>
              {editionLabel(e)} ({e.id})
            </option>
          ))}
        </Select>
      )}
    </div>
  );
}
