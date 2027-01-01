"use client";

import Link from "next/link";
import { useState } from "react";
import { useParams } from "next/navigation";
import { keepPreviousData } from "@tanstack/react-query";
import { api, library } from "@/lib/library/client";
import { displayLocalized } from "@/lib/localized";
import { useLanguages } from "@/lib/queries";
import { Pager } from "@/components/pager";
import { QueryTable } from "@/components/query-table";
import { TextLink } from "@/components/refs";
import { TagsCard } from "@/components/tags-card";
import { Badge, Card, DefinitionList, ErrorBox, Id, Loading, PageHeader, Select, Td } from "@/components/ui";

const RELATED_LIMIT = 20;

export default function SegmentPage() {
  const { id } = useParams<{ id: string }>();
  const segment = api.useQuery("get", "/v2/segments/{segment_id}", { params: { path: { segment_id: id } } });

  if (segment.isPending) return <Loading />;
  if (segment.error) return <ErrorBox error={segment.error} />;
  const s = segment.data;

  return (
    <>
      <PageHeader
        title={`Segment ${s.reference ?? ""}`.trim()}
        breadcrumbs={[
          { label: "Texts", href: "/texts" },
          { label: displayLocalized(s.title), href: `/texts/${s.text_id}` },
          { label: "Edition", href: `/editions/${s.edition_id}/segments` },
          { label: "Segment" },
        ]}
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <Card title="Text">
          <p className="text-lg leading-relaxed whitespace-pre-wrap">{s.text_lines.join("")}</p>
        </Card>
        <div className="flex flex-col gap-6">
          <Card title="Details">
            <DefinitionList
              items={[
                ["ID", <Id key="id" value={s.id} />],
                ["Type", <Badge key="t">{s.type}</Badge>],
                ["Reference", s.reference],
                ["Span", `${s.lines[0].start}–${s.lines.at(-1)!.end}`],
                ["Lines", s.lines.length],
                ["Text", <TextLink key="x" id={s.text_id} title={s.title} />],
                [
                  "Edition",
                  <Link key="e" href={`/editions/${s.edition_id}`} className="text-blue-700 hover:underline">
                    {s.edition_id}
                  </Link>,
                ],
              ]}
            />
          </Card>
          <TagsCard
            tagIds={s.tag_ids}
            onAdd={(tag_id) =>
              library.PUT("/v2/segments/{segment_id}/tags/{tag_id}", { params: { path: { segment_id: id, tag_id } } })
            }
            onRemove={(tag_id) =>
              library.DELETE("/v2/segments/{segment_id}/tags/{tag_id}", {
                params: { path: { segment_id: id, tag_id } },
              })
            }
          />
        </div>
      </div>
      <div className="mt-6">
        <RelatedSegments segmentId={id} />
      </div>
    </>
  );
}

function RelatedSegments({ segmentId }: { segmentId: string }) {
  const languages = useLanguages();
  const [language, setLanguage] = useState("");
  const [offset, setOffset] = useState(0);
  const query = { language: language || undefined, limit: RELATED_LIMIT, offset };
  const related = api.useQuery(
    "get",
    "/v2/segments/{segment_id}/related",
    { params: { path: { segment_id: segmentId }, query } },
    { placeholderData: keepPreviousData },
  );

  return (
    <Card
      title="Related segments"
      actions={
        <Select
          className="w-auto"
          value={language}
          onChange={(e) => {
            setLanguage(e.target.value);
            setOffset(0);
          }}
        >
          <option value="">All languages</option>
          {languages.data?.map((l) => (
            <option key={l.code} value={l.code}>
              {l.name}
            </option>
          ))}
        </Select>
      }
    >
      <p className="mb-3 text-sm text-zinc-600">Segments in other editions linked to this one through alignments.</p>
      <QueryTable
        query={related}
        items={related.data?.items}
        head={["Text", "Ref.", "Content", ""]}
        empty="No related segments."
      >
        {(r) => (
          <tr key={r.id}>
            <Td className="max-w-48">
              <TextLink id={r.text_id} title={r.title} />
            </Td>
            <Td className="font-mono text-xs">{r.reference}</Td>
            <Td className="max-w-xl">
              <span className="line-clamp-3 whitespace-pre-wrap">{r.text_lines.join("")}</span>
            </Td>
            <Td className="text-right">
              <Link href={`/segments/${r.id}`} className="text-sm text-blue-700 hover:underline">
                Open
              </Link>
            </Td>
          </tr>
        )}
      </QueryTable>
      <Pager page={related.data} offset={offset} limit={RELATED_LIMIT} onChange={setOffset} />
    </Card>
  );
}
