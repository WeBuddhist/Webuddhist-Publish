"use client";

import Link from "next/link";
import { useState } from "react";
import { keepPreviousData } from "@tanstack/react-query";
import { api } from "@/lib/library/client";
import { displayLocalized } from "@/lib/localized";
import { useTags, withVariants } from "@/lib/queries";
import { MIN_CHARACTERS, useSearchTerm } from "@/lib/use-search-term";
import { CategorySelect } from "@/components/category-select";
import { Pager } from "@/components/pager";
import { QueryTable } from "@/components/query-table";
import { CategoryNames, TagBadges } from "@/components/refs";
import { ButtonLink, Card, Id, Input, PageHeader, Select, Td } from "@/components/ui";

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
    title: useSearchTerm(title, MIN_CHARACTERS),
    category_id: categoryId ?? undefined,
    tag_id: tagId ? [tagId] : undefined,
    bdrc: useSearchTerm(bdrc),
  };

  const languages = api.useQuery(
    "get",
    "/v2/texts/languages",
    { params: { query: { category_id: filters.category_id, tag_id: filters.tag_id, bdrc: filters.bdrc } } },
    { select: (found) => withVariants(found), placeholderData: keepPreviousData },
  );

  const query = { ...filters, language: language || undefined, limit: LIMIT, offset };
  const texts = api.useQuery("get", "/v2/texts", { params: { query } }, { placeholderData: keepPreviousData });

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
            {language && !languages.data?.some((l) => l.code === language) && (
              <option value={language}>{language} (0)</option>
            )}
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

        <QueryTable
          query={texts}
          items={texts.data?.items}
          head={["Title", "Language", "Categories", "Tags", "Editions", "ID"]}
          empty="No texts match these filters."
        >
          {(t) => (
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
                <CategoryNames ids={t.category_ids} />
              </Td>
              <Td>
                <TagBadges ids={t.tag_ids} />
              </Td>
              <Td className="text-center">{t.editions.length}</Td>
              <Td>
                <Id value={t.id} />
              </Td>
            </tr>
          )}
        </QueryTable>
        <Pager page={texts.data} offset={offset} limit={LIMIT} onChange={setOffset} />
      </Card>
    </>
  );
}
