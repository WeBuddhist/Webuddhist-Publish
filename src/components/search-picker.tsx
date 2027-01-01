"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useDebounced } from "@/lib/use-debounced";
import { Button, Input, cx } from "./ui";

export type PickerItem = { id: string; label: string; detail?: string | null };

/**
 * Pick one record by searching for it, or by pasting its ID.
 * `search` runs once the query has `minChars` characters; `resolve` turns the
 * current ID into a label so the chosen record is shown by name.
 */
export function SearchPicker({
  value,
  onChange,
  search,
  resolve,
  queryKey,
  placeholder = "Search…",
  minChars = 2,
}: {
  value: string | null;
  onChange: (id: string | null) => void;
  search: (query: string) => Promise<PickerItem[]>;
  resolve: (id: string) => Promise<PickerItem>;
  /** Unique name for caching, e.g. "persons". */
  queryKey: string;
  placeholder?: string;
  minChars?: number;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const term = query.trim();
  const searchTerm = useDebounced(term);

  const results = useQuery({
    queryKey: ["picker", queryKey, "search", searchTerm],
    queryFn: () => search(searchTerm),
    enabled: open && searchTerm.length >= minChars,
    staleTime: 60_000,
  });

  const selected = useQuery({
    queryKey: ["picker", queryKey, "resolve", value],
    queryFn: () => resolve(value!),
    enabled: !!value,
    staleTime: 5 * 60_000,
    retry: false,
  });

  if (value) {
    return (
      <div className="flex items-center gap-2 rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 text-sm">
        <span className="min-w-0 flex-1 truncate">
          {selected.data ? (
            <>
              <span className="font-medium">{selected.data.label}</span>
              {selected.data.detail && <span className="text-zinc-500"> · {selected.data.detail}</span>}
            </>
          ) : selected.isError ? (
            <span className="text-red-700">Not found</span>
          ) : (
            <span className="text-zinc-400">Loading…</span>
          )}
          <code className="ml-2 font-mono text-xs text-zinc-500">{value}</code>
        </span>
        <Button size="sm" variant="ghost" onClick={() => onChange(null)}>
          Change
        </Button>
      </div>
    );
  }

  const pasteId = term.length >= 10 && !term.includes(" ") ? term : null;

  return (
    <div className="relative">
      <Input
        value={query}
        placeholder={placeholder}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
      />
      {open && term.length >= minChars && (
        <ul className="absolute z-20 mt-1 max-h-72 w-full overflow-y-auto rounded-md border border-zinc-200 bg-white py-1 text-sm shadow-lg">
          {pasteId && (
            <PickerOption onPick={() => onChange(pasteId)}>
              Use ID <code className="font-mono">{pasteId}</code>
            </PickerOption>
          )}
          {results.isFetching && <li className="px-3 py-1.5 text-zinc-500">Searching…</li>}
          {results.error && <li className="px-3 py-1.5 text-red-700">{String(results.error.message)}</li>}
          {results.data?.length === 0 && <li className="px-3 py-1.5 text-zinc-500">No matches</li>}
          {results.data?.map((item) => (
            <PickerOption key={item.id} onPick={() => onChange(item.id)}>
              <span className="font-medium">{item.label}</span>
              {item.detail && <span className="text-zinc-500"> · {item.detail}</span>}
            </PickerOption>
          ))}
        </ul>
      )}
    </div>
  );
}

function PickerOption({ onPick, children }: { onPick: () => void; children: React.ReactNode }) {
  return (
    <li>
      <button
        type="button"
        // onMouseDown so the pick happens before the input's blur closes the list
        onMouseDown={(e) => {
          e.preventDefault();
          onPick();
        }}
        className={cx("block w-full px-3 py-1.5 text-left hover:bg-zinc-100")}
      >
        {children}
      </button>
    </li>
  );
}
