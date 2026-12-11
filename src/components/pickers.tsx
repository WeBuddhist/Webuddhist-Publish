"use client";

import { unwrap } from "@/lib/api";
import { library } from "@/lib/library/client";
import { displayLocalized } from "@/lib/localized";
import { useTags } from "@/lib/queries";
import { SearchPicker, type PickerItem } from "./search-picker";
import { cx } from "./ui";

type PickerProps = { value: string | null; onChange: (id: string | null) => void };

export function PersonPicker({ value, onChange }: PickerProps) {
  return (
    <SearchPicker
      value={value}
      onChange={onChange}
      queryKey="persons"
      placeholder="Search persons by name, or paste an ID…"
      search={async (q) => {
        const res = await unwrap(library.GET("/v2/persons", { params: { query: { name: q, limit: 20 } } }));
        return res.items.map(
          (p): PickerItem => ({ id: p.id, label: displayLocalized(p.name), detail: p.bdrc ?? undefined }),
        );
      }}
      resolve={async (id) => {
        const p = await unwrap(library.GET("/v2/persons/{person_id}", { params: { path: { person_id: id } } }));
        return { id: p.id, label: displayLocalized(p.name), detail: p.bdrc ?? undefined };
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
      search={async (q) => {
        const res = await unwrap(library.GET("/v2/texts", { params: { query: { title: q, limit: 20 } } }));
        return res.items.map((t): PickerItem => ({ id: t.id, label: displayLocalized(t.title), detail: t.language }));
      }}
      resolve={async (id) => {
        const t = await unwrap(library.GET("/v2/texts/{text_id}", { params: { path: { text_id: id } } }));
        return { id: t.id, label: displayLocalized(t.title), detail: t.language };
      }}
    />
  );
}

/** Toggle tags on and off; `value` is the list of selected tag IDs. */
export function TagChecklist({ value, onChange }: { value: string[]; onChange: (ids: string[]) => void }) {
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
            onClick={() => onChange(on ? value.filter((id) => id !== t.id) : [...value, t.id])}
            className={cx(
              "rounded-full border px-3 py-1 text-sm",
              on ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100",
            )}
          >
            {displayLocalized(t.title)}
          </button>
        );
      })}
    </div>
  );
}
