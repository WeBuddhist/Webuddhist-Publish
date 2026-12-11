"use client";

import { useState } from "react";
import type { Localized } from "@/lib/localized";
import { LocalizedEditor } from "./localized-editor";
import { Button } from "./ui";

type Item = { id: number; value: Localized | null };

let nextItemId = 0;

/**
 * Edits a list of language → text maps (alternative names and titles).
 * Uncontrolled like LocalizedEditor: `onChange` receives only the non-empty items.
 */
export function LocalizedListEditor({
  defaultValue,
  onChange,
  addLabel = "+ Add",
}: {
  defaultValue?: Localized[] | null;
  onChange: (value: Localized[]) => void;
  addLabel?: string;
}) {
  const [items, setItems] = useState<Item[]>(() =>
    (defaultValue ?? []).map((value) => ({ id: nextItemId++, value })),
  );

  const commit = (next: Item[]) => {
    setItems(next);
    onChange(next.map((i) => i.value).filter((v): v is Localized => v !== null));
  };

  return (
    <div className="flex flex-col gap-3">
      {items.map((item, index) => (
        <div key={item.id} className="rounded-md border border-zinc-200 p-3">
          <div className="mb-2 flex items-center justify-between text-xs text-zinc-500">
            <span>#{index + 1}</span>
            <Button size="sm" variant="dangerGhost" onClick={() => commit(items.filter((i) => i.id !== item.id))}>
              Remove
            </Button>
          </div>
          <LocalizedEditor
            defaultValue={item.value}
            onChange={(value) => commit(items.map((i) => (i.id === item.id ? { ...i, value } : i)))}
          />
        </div>
      ))}
      <div>
        <Button size="sm" onClick={() => commit([...items, { id: nextItemId++, value: null }])}>
          {addLabel}
        </Button>
      </div>
    </div>
  );
}
