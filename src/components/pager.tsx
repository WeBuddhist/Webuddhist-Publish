"use client";

import { Button } from "./ui";

/** Previous/next paging for the library's offset + limit lists. */
export function Pager({
  offset,
  limit,
  count,
  hasMore,
  onChange,
}: {
  offset: number;
  limit: number;
  /** Items on the current page. */
  count: number;
  hasMore: boolean;
  onChange: (offset: number) => void;
}) {
  if (offset === 0 && !hasMore) return null;
  return (
    <div className="flex items-center justify-between gap-3 pt-3 text-sm text-zinc-600">
      <span>{count === 0 ? "No results" : `Showing ${offset + 1}–${offset + count}`}</span>
      <div className="flex gap-2">
        <Button size="sm" disabled={offset === 0} onClick={() => onChange(Math.max(0, offset - limit))}>
          ← Previous
        </Button>
        <Button size="sm" disabled={!hasMore} onClick={() => onChange(offset + limit)}>
          Next →
        </Button>
      </div>
    </div>
  );
}
