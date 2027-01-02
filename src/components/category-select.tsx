"use client";

import { useQuery } from "@tanstack/react-query";
import { unwrap } from "@/lib/api";
import { library } from "@/lib/library/client";
import { displayLocalized } from "@/lib/localized";
import { useCategories } from "@/lib/queries";
import { Select } from "./ui";

async function categoryPath(id: string): Promise<string[]> {
  const path: string[] = [];
  let current: string | null = id;
  while (current && path.length < 20) {
    path.unshift(current);
    const category: { parent_id?: string | null } = await unwrap(
      library.GET("/v2/categories/{category_id}", { params: { path: { category_id: current } } }),
    );
    current = category.parent_id ?? null;
  }
  return path;
}

/**
 * Pick a category from the tree: one dropdown per level. Choosing a category
 * that has subcategories shows another dropdown to go deeper (optional).
 */
export function CategorySelect({
  value,
  onChange,
  emptyLabel = "Choose a category…",
}: {
  value: string | null;
  onChange: (id: string | null) => void;
  emptyLabel?: string;
}) {
  const path = useQuery({
    queryKey: ["categories", "path", value],
    queryFn: () => categoryPath(value!),
    enabled: !!value,
    staleTime: 5 * 60_000,
  });

  const ids = value ? (path.data ?? [value]) : [];

  return (
    <div className="flex flex-wrap gap-2">
      <Level parentId={null} selected={ids[0] ?? null} onChange={onChange} emptyLabel={emptyLabel} />
      {ids.map((id, i) => (
        <Level
          key={id}
          parentId={id}
          selected={ids[i + 1] ?? null}
          onChange={(child) => onChange(child ?? id)}
          emptyLabel="(this level)"
          hideWhenEmpty
        />
      ))}
    </div>
  );
}

function Level({
  parentId,
  selected,
  onChange,
  emptyLabel,
  hideWhenEmpty,
}: {
  parentId: string | null;
  selected: string | null;
  onChange: (id: string | null) => void;
  emptyLabel: string;
  hideWhenEmpty?: boolean;
}) {
  const categories = useCategories(parentId);
  if (hideWhenEmpty && !categories.data?.length) return null;
  return (
    <Select
      className="w-auto min-w-48"
      value={selected ?? ""}
      onChange={(e) => onChange(e.target.value || null)}
      disabled={categories.isPending}
    >
      <option value="">{categories.isPending ? "Loading…" : emptyLabel}</option>
      {categories.data?.map((c) => (
        <option key={c.id} value={c.id}>
          {displayLocalized(c.title)}
        </option>
      ))}
    </Select>
  );
}

/** Pick the categories of a text: at most one below each top-level category. */
export function CategoriesSelect({ value, onChange }: { value: string[]; onChange: (ids: string[]) => void }) {
  return (
    <div className="flex flex-col gap-2">
      {[...value, null].map((category, i) => (
        <CategorySelect
          key={i}
          value={category}
          onChange={(id) => onChange([...value.slice(0, i), ...(id ? [id] : []), ...value.slice(i + 1)])}
          emptyLabel={category ? "(remove)" : value.length ? "Add another category…" : undefined}
        />
      ))}
    </div>
  );
}
