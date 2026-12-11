"use client";

import Link from "next/link";
import { useState } from "react";
import { useParams } from "next/navigation";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { errorText, unwrap } from "@/lib/api";
import { library } from "@/lib/library/client";
import { displayLocalized } from "@/lib/localized";
import { useLanguages, useText } from "@/lib/queries";
import { Pager } from "@/components/pager";
import { TagChecklist } from "@/components/pickers";
import { TextLink } from "@/components/refs";
import { useToast } from "@/components/toast";
import {
  Badge,
  Card,
  DefinitionList,
  Empty,
  ErrorBox,
  Id,
  Loading,
  PageHeader,
  Select,
  Table,
  Td,
} from "@/components/ui";

const RELATED_LIMIT = 20;

function useSegment(id: string) {
  return useQuery({
    queryKey: ["segment", id],
    queryFn: () => unwrap(library.GET("/v2/segments/{segment_id}", { params: { path: { segment_id: id } } })),
  });
}

function useSegmentContent(id: string) {
  return useQuery({
    queryKey: ["segment", id, "content"],
    queryFn: () => unwrap(library.GET("/v2/segments/{segment_id}/content", { params: { path: { segment_id: id } } })),
    staleTime: 60_000,
  });
}

export default function SegmentPage() {
  const { id } = useParams<{ id: string }>();
  const segment = useSegment(id);
  const content = useSegmentContent(id);
  const text = useText(segment.data?.text_id);

  if (segment.isPending) return <Loading />;
  if (segment.error) return <ErrorBox error={segment.error} />;
  const s = segment.data;
  const textTitle = text.data ? displayLocalized(text.data.title) : "…";

  return (
    <>
      <PageHeader
        title={`Segment ${s.reference ?? ""}`.trim()}
        breadcrumbs={[
          { label: "Texts", href: "/texts" },
          { label: textTitle, href: `/texts/${s.text_id}` },
          { label: "Edition", href: `/editions/${s.edition_id}/segments` },
          { label: "Segment" },
        ]}
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <Card title="Text">
          {content.isPending && <Loading />}
          <ErrorBox error={content.error} />
          {content.data !== undefined && <p className="text-lg leading-relaxed whitespace-pre-wrap">{content.data}</p>}
        </Card>
        <div className="flex flex-col gap-6">
          <Card title="Details">
            <DefinitionList
              items={[
                ["ID", <Id key="id" value={s.id} />],
                ["Type", <Badge key="t">{s.type ?? "paragraph"}</Badge>],
                ["Reference", s.reference],
                ["Span", `${s.lines[0].start}–${s.lines.at(-1)!.end}`],
                ["Lines", s.lines.length],
                ["Text", <TextLink key="x" id={s.text_id} />],
                [
                  "Edition",
                  <Link key="e" href={`/editions/${s.edition_id}`} className="text-blue-700 hover:underline">
                    {s.edition_id}
                  </Link>,
                ],
              ]}
            />
          </Card>
          <SegmentTags segmentId={id} tagIds={s.tag_ids ?? []} />
        </div>
      </div>
      <div className="mt-6">
        <RelatedSegments segmentId={id} />
      </div>
    </>
  );
}

function SegmentTags({ segmentId, tagIds }: { segmentId: string; tagIds: string[] }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const toggle = useMutation({
    mutationFn: async (next: string[]) => {
      for (const tag_id of next.filter((t) => !tagIds.includes(t))) {
        await unwrap(
          library.POST("/v2/segments/{segment_id}/tags/{tag_id}", { params: { path: { segment_id: segmentId, tag_id } } }),
        );
      }
      for (const tag_id of tagIds.filter((t) => !next.includes(t))) {
        await unwrap(
          library.DELETE("/v2/segments/{segment_id}/tags/{tag_id}", {
            params: { path: { segment_id: segmentId, tag_id } },
          }),
        );
      }
    },
    onSuccess: () => toast("Tags updated"),
    onError: (err) => toast(errorText(err), "error"),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["segment", segmentId] }),
  });
  return (
    <Card title="Tags" actions={toggle.isPending ? <span className="text-xs text-zinc-500">Saving…</span> : null}>
      <TagChecklist value={tagIds} onChange={(next) => toggle.mutate(next)} />
    </Card>
  );
}

function RelatedSegments({ segmentId }: { segmentId: string }) {
  const languages = useLanguages();
  const [language, setLanguage] = useState("");
  const [offset, setOffset] = useState(0);
  const query = { language: language || undefined, limit: RELATED_LIMIT, offset };
  const related = useQuery({
    queryKey: ["segment", segmentId, "related", query],
    queryFn: () =>
      unwrap(library.GET("/v2/segments/{segment_id}/related", { params: { path: { segment_id: segmentId }, query } })),
    placeholderData: keepPreviousData,
  });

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
      <p className="mb-3 text-sm text-zinc-600">
        Segments in other editions linked to this one through alignments.
      </p>
      {related.isPending && <Loading />}
      <ErrorBox error={related.error} />
      {related.data?.items.length === 0 && <Empty>No related segments.</Empty>}
      {!!related.data?.items.length && (
        <Table head={["Text", "Ref.", "Content", ""]}>
          {related.data.items.map((r) => (
            <tr key={r.id}>
              <Td className="max-w-48">
                <TextLink id={r.text_id} />
              </Td>
              <Td className="font-mono text-xs">{r.reference}</Td>
              <Td className="max-w-xl">
                <SegmentText id={r.id} />
              </Td>
              <Td className="text-right">
                <Link href={`/segments/${r.id}`} className="text-sm text-blue-700 hover:underline">
                  Open
                </Link>
              </Td>
            </tr>
          ))}
        </Table>
      )}
      {related.data && (
        <Pager
          offset={offset}
          limit={RELATED_LIMIT}
          count={related.data.items.length}
          hasMore={related.data.has_more}
          onChange={setOffset}
        />
      )}
    </Card>
  );
}

function SegmentText({ id }: { id: string }) {
  const content = useSegmentContent(id);
  if (content.isPending) return <span className="text-zinc-400">…</span>;
  if (content.error) return <span className="text-red-700">{errorText(content.error)}</span>;
  return <span className="line-clamp-3 whitespace-pre-wrap">{content.data}</span>;
}
