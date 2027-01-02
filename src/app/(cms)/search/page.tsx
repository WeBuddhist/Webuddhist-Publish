"use client";

import Link from "next/link";
import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { api } from "@/lib/library/client";
import type { components } from "@/lib/library/schema";
import type { Localized } from "@/lib/localized";
import { useTexts } from "@/lib/queries";
import { cpSlice } from "@/lib/text-ops";
import { MIN_CHARACTERS } from "@/lib/use-search-term";
import { EditionPicker } from "@/components/edition-picker";
import { TextPicker } from "@/components/pickers";
import { TextLink } from "@/components/refs";
import { Button, Card, Empty, ErrorBox, Field, Input, Loading, PageHeader, Select } from "@/components/ui";

type Result = components["schemas"]["ContentSearchResult"];
type SearchType = "exact" | "similar";
type Search = { query: string; type: SearchType; limit: number; textId: string | null; editionId: string | null };

/** The search lives in the URL (?q=…&type=…), so results can be shared and survive a reload. */
function readSearch(params: URLSearchParams): Search | null {
  const query = params.get("q")?.trim() ?? "";
  if (query.length < MIN_CHARACTERS) return null;
  return {
    query,
    type: params.get("type") === "similar" ? "similar" : "exact",
    limit: Number(params.get("limit")) || 20,
    textId: params.get("text"),
    editionId: params.get("edition"),
  };
}

export default function SearchPage() {
  const router = useRouter();
  const pathname = usePathname();
  const search = readSearch(useSearchParams());
  const [query, setQuery] = useState(search?.query ?? "");
  const [type, setType] = useState<SearchType>(search?.type ?? "exact");
  const [limit, setLimit] = useState(search?.limit ?? 20);
  const [scope, setScope] = useState<"all" | "text" | "edition">(
    search?.editionId ? "edition" : search?.textId ? "text" : "all",
  );
  const [textId, setTextId] = useState<string | null>(search?.textId ?? null);
  const [editionId, setEditionId] = useState<string | null>(search?.editionId ?? null);
  const setSearch = (next: Search) => {
    const params = new URLSearchParams({ q: next.query, type: next.type, limit: String(next.limit) });
    if (next.textId) params.set("text", next.textId);
    if (next.editionId) params.set("edition", next.editionId);
    router.replace(`${pathname}?${params}`);
  };

  const searchQuery = {
    query: search?.query ?? "",
    search_type: search?.type,
    limit: search?.limit,
    text_id: search?.textId,
    edition_id: search?.editionId,
  };
  const results = api.useQuery("get", "/v2/content-search", { params: { query: searchQuery } }, { enabled: !!search });
  const texts = useTexts([...new Set(results.data?.map((r) => r.text_id))]);

  return (
    <>
      <PageHeader
        title="Search content"
        description="Find where words or passages occur in the library's texts. Exact finds the characters as typed; similar finds passages with almost the same words."
      />
      <Card>
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            setSearch({
              query: query.trim(),
              type,
              limit,
              textId: scope === "text" ? textId : null,
              editionId: scope === "edition" ? editionId : null,
            });
          }}
        >
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-72 flex-1">
              <Field label="Search for">
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Words or a passage (2+ letters)…"
                />
              </Field>
            </div>
            <Field label="Match">
              <Select className="w-44" value={type} onChange={(e) => setType(e.target.value as SearchType)}>
                <option value="exact">Exact</option>
                <option value="similar">Similar words</option>
              </Select>
            </Field>
            <Field label="Results">
              <Select className="w-24" value={limit} onChange={(e) => setLimit(Number(e.target.value))}>
                {[10, 20, 50, 100].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="In">
              <Select className="w-40" value={scope} onChange={(e) => setScope(e.target.value as typeof scope)}>
                <option value="all">All texts</option>
                <option value="text">One text</option>
                <option value="edition">One edition</option>
              </Select>
            </Field>
            <Button type="submit" variant="primary" disabled={query.trim().length < MIN_CHARACTERS}>
              Search
            </Button>
          </div>
          {scope === "text" && (
            <Field label="Text">
              <TextPicker value={textId} onChange={setTextId} />
            </Field>
          )}
          {scope === "edition" && (
            <Field label="Edition">
              <EditionPicker value={editionId} onChange={setEditionId} />
            </Field>
          )}
        </form>
      </Card>

      {search && (
        <Card className="mt-6" title={results.data ? `Results (${results.data.length})` : "Results"}>
          {results.isFetching && !results.data && <Loading label="Searching…" />}
          <ErrorBox error={results.error} />
          {results.data?.length === 0 && <Empty>Nothing found.</Empty>}
          {!!results.data?.length && (
            <ol className="flex flex-col divide-y divide-zinc-100">
              {results.data.map((r) => (
                <ResultRow
                  key={`${r.edition_id}-${(r.match_span ?? r.context_span).start}`}
                  result={r}
                  title={texts.data?.get(r.text_id)?.title}
                />
              ))}
            </ol>
          )}
        </Card>
      )}
    </>
  );
}

/** The context with the match (when the library gives one) highlighted. */
function Context({ result }: { result: Result }) {
  const { context, context_span: ctx, match_span: match } = result;
  if (!match || match.start < ctx.start || match.end > ctx.end) {
    return <span>{context}</span>;
  }
  const from = match.start - ctx.start;
  const to = match.end - ctx.start;
  return (
    <span>
      {cpSlice(context, 0, from)}
      <mark className="rounded bg-amber-200 px-0.5">{cpSlice(context, from, to)}</mark>
      {cpSlice(context, to)}
    </span>
  );
}

function ResultRow({ result, title }: { result: Result; title: Localized | undefined }) {
  return (
    <li className="flex flex-col gap-1 py-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <TextLink id={result.text_id} title={title} />
        <Link href={`/editions/${result.edition_id}`} className="font-mono text-xs text-zinc-500 hover:underline">
          edition {result.edition_id}
        </Link>
        <span className="font-mono text-xs text-zinc-400">
          characters {result.context_span.start}–{result.context_span.end} · score {result.score.toFixed(2)}
        </span>
      </div>
      <p className="text-sm whitespace-pre-wrap text-zinc-800">…<Context result={result} />…</p>
      {result.segment_ids.length > 0 && (
        <div className="flex flex-wrap gap-2 text-xs">
          {result.segment_ids.map((s) => (
            <Link key={s} href={`/segments/${s}`} className="font-mono text-blue-700 hover:underline">
              segment {s}
            </Link>
          ))}
        </div>
      )}
    </li>
  );
}
