"use client";

import { unwrap } from "@/lib/api";
import { library } from "@/lib/library/client";
import type { components } from "@/lib/library/schema";
import { displayLocalized } from "@/lib/localized";
import { useTags } from "@/lib/queries";
import { SearchPicker, type PickerItem } from "./search-picker";
import { cx } from "./ui";

type S = components["schemas"];
type PickerProps = { value: string | null; onChange: (id: string | null) => void };

const personItem = ({ id, name, bdrc }: S["PersonOutput"]): PickerItem => ({
  id,
  label: displayLocalized(name),
  detail: bdrc,
});

const textItem = ({ id, title, language }: S["TextOutput"]): PickerItem => ({
  id,
  label: displayLocalized(title),
  detail: language,
});

export function PersonPicker({ value, onChange }: PickerProps) {
  return (
    <SearchPicker
      value={value}
      onChange={onChange}
      queryKey="persons"
      placeholder="Search persons by name, or paste an ID…"
      search={async (name) => {
        const page = await unwrap(library.GET("/v2/persons", { params: { query: { name, limit: 20 } } }));
        return page.items.map(personItem);
      }}
      resolve={async (person_id) => {
        const person = await unwrap(library.GET("/v2/persons/{person_id}", { params: { path: { person_id } } }));
        return personItem(person);
      }}
    />
  );
}

export function TextPicker({ value, onChange }: PickerProps) {
  return (
    <SearchPicker
      value={value}
      onChange={onChange}
      queryKey="texts"
      placeholder="Search texts by title, or paste an ID…"
      search={async (title) => {
        const page = await unwrap(library.GET("/v2/texts", { params: { query: { title, limit: 20 } } }));
        return page.items.map(textItem);
      }}
      resolve={async (text_id) => {
        const text = await unwrap(library.GET("/v2/texts/{text_id}", { params: { path: { text_id } } }));
        return textItem(text);
      }}
    />
  );
}

/** Toggle tags on and off; `value` is the list of selected tag IDs. */
export function TagChecklist({ value, onToggle }: { value: string[]; onToggle: (id: string) => void }) {
  const tags = useTags();
  if (tags.isPending) return <p className="text-sm text-zinc-500">Loading tags…</p>;
  if (!tags.data?.length) return <p className="text-sm text-zinc-500">No tags exist yet.</p>;
  const selected = new Set(value);
  return (
    <div className="flex flex-wrap gap-2">
      {tags.data.map((t) => {
        const on = selected.has(t.id);
        return (
          <button
            key={t.id}
            type="button"
            aria-pressed={on}
            onClick={() => onToggle(t.id)}
            className={cx(
              "rounded-full border px-3 py-1 text-sm",
              on
                ? "border-zinc-900 bg-zinc-900 text-white"
                : "border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100",
            )}
          >
            {displayLocalized(t.title)}
          </button>
        );
      })}
    </div>
  );
}
