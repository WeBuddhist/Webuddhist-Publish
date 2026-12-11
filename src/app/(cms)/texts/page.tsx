"use client";

import Link from "next/link";
import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { unwrap } from "@/lib/api";
import { library } from "@/lib/library/client";
import { displayLocalized } from "@/lib/localized";
import { useTags } from "@/lib/queries";
import { CategorySelect } from "@/components/category-select";
import { Pager } from "@/components/pager";
import { CategoryName, TagBadges } from "@/components/refs";
import { ButtonLink, Card, Empty, ErrorBox, Id, Input, Loading, PageHeader, Select, Table, Td } from "@/components/ui";

const LIMIT = 50;

export default function TextsPage() {
  const tags = useTags();
  const [title, setTitle] = useState("");
  const [language, setLanguage] = useState("");
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [tagId, setTagId] = useState("");
  const [bdrc, setBdrc] = useState("");
  const [offset, setOffset] = useState(0);

  const filters = {
    title: title.trim().length >= 2 ? title.trim() : undefined,
    category_id: categoryId ?? undefined,
    tag_id: tagId ? [tagId] : undefined,
    bdrc: bdrc.trim() || undefined,
  };

  const languages = useQuery({
    queryKey: ["texts", "languages", filters.category_id, filters.tag_id, filters.bdrc],
    queryFn: () =>
      unwrap(
        library.GET("/v2/texts/languages", {
          params: { query: { category_id: filters.category_id, tag_id: filters.tag_id, bdrc: filters.bdrc } },
        }),
      ),
    placeholderData: keepPreviousData,
  });

  const query = { ...filters, language: language || undefined, limit: LIMIT, offset };
  const texts = useQuery({
    queryKey: ["texts", "list", query],
    queryFn: () => unwrap(library.GET("/v2/texts", { params: { query } })),
    placeholderData: keepPreviousData,
  });

  // Any filter change starts again from the first page.
  const reset =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      set(v);
      setOffset(0);
    };

  return (
    <>
      <PageHeader
        title="Texts"
        description="Works in the library. Open a text to manage its editions, tags and audio."
        actions={
          <ButtonLink href="/texts/new" variant="primary">
            New text
          </ButtonLink>
        }
      />
      <Card>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <Input
            className="w-64"
            placeholder="Search title (2+ letters)…"
            value={title}
            onChange={(e) => reset(setTitle)(e.target.value)}
          />
          <Select className="w-auto" value={language} onChange={(e) => reset(setLanguage)(e.target.value)}>
            <option value="">All languages</option>
            {languages.data?.map((l) => (
              <option key={l.code} value={l.code}>
                {l.name} ({l.text_count})
              </option>
            ))}
          </Select>
          <CategorySelect value={categoryId} onChange={reset(setCategoryId)} emptyLabel="All categories" />
          <Select className="w-auto" value={tagId} onChange={(e) => reset(setTagId)(e.target.value)}>
            <option value="">All tags</option>
            {tags.data?.map((t) => (
              <option key={t.id} value={t.id}>
                {displayLocalized(t.title)}
              </option>
            ))}
          </Select>
          <Input className="w-36" placeholder="BDRC ID" value={bdrc} onChange={(e) => reset(setBdrc)(e.target.value)} />
        </div>

        {texts.isPending && <Loading />}
        <ErrorBox error={texts.error} />
        {texts.data?.items.length === 0 && <Empty>No texts match these filters.</Empty>}
        {!!texts.data?.items.length && (
          <Table head={["Title", "Language", "Category", "Tags", "Editions", "ID"]}>
            {texts.data.items.map((t) => (
              <tr key={t.id} className={texts.isPlaceholderData ? "opacity-50" : undefined}>
                <Td>
                  <Link href={`/texts/${t.id}`} className="font-medium text-blue-700 hover:underline">
                    {displayLocalized(t.title)}
                  </Link>
                  {(t.translation_of || t.commentary_of) && (
                    <span className="ml-2 text-xs text-zinc-500">
                      {t.translation_of ? "translation" : "commentary"}
                    </span>
                  )}
                </Td>
                <Td className="font-mono text-xs">{t.language}</Td>
                <Td className="text-xs">
                  <CategoryName id={t.category_id} />
                </Td>
                <Td>
                  <TagBadges ids={t.tag_ids} />
                </Td>
                <Td className="text-center">{t.editions?.length ?? 0}</Td>
                <Td>
                  <Id value={t.id} />
                </Td>
              </tr>
            ))}
          </Table>
        )}
        {texts.data && (
          <Pager
            offset={offset}
            limit={LIMIT}
            count={texts.data.items.length}
            hasMore={texts.data.has_more}
            onChange={setOffset}
          />
        )}
      </Card>
    </>
  );
}
