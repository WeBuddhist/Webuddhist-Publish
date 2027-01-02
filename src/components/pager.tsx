"use client";

import { Button } from "./ui";

/** Previous/next paging for the library's offset + limit lists. */
export function Pager({
  page,
  offset,
  limit,
  onChange,
}: {
  page: { items: unknown[]; has_more: boolean } | undefined;
  offset: number;
  limit: number;
  onChange: (offset: number) => void;
}) {
  if (!page || (offset === 0 && !page.has_more)) return null;
  const count = page.items.length;
  return (
    <div className="flex items-center justify-between gap-3 pt-3 text-sm text-zinc-600">
      <span>{count === 0 ? "No results" : `Showing ${offset + 1}–${offset + count}`}</span>
      <div className="flex gap-2">
        <Button size="sm" disabled={offset === 0} onClick={() => onChange(Math.max(0, offset - limit))}>
          ← Previous
        </Button>
        <Button size="sm" disabled={!page.has_more} onClick={() => onChange(offset + limit)}>
          Next →
        </Button>
      </div>
    </div>
  );
}
