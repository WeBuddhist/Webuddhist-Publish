"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { unwrap } from "@/lib/api";
import { library } from "@/lib/library/client";
import type { components } from "@/lib/library/schema";
import { useEditionContent, useSegmentation } from "@/lib/queries";
import { generateSegments, type SegmentMode } from "@/lib/text-ops";
import { ConfirmDelete } from "@/components/confirm-delete";
import { JsonField, parseJson } from "@/components/json-field";
import { Pager } from "@/components/pager";
import { useToast } from "@/components/toast";
import { Badge, Button, Card, Empty, ErrorBox, Field, Id, Input, Loading, Select, Table, Td } from "@/components/ui";

type SegmentationInput = components["schemas"]["SegmentationInput"];

const LIMIT = 50;

export default function SegmentsPage() {
  const { id } = useParams<{ id: string }>();
  const segmentation = useSegmentation(id);
  const queryClient = useQueryClient();
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["segmentation", id] });
    queryClient.invalidateQueries({ queryKey: ["segments", id] });
  };

  if (segmentation.isPending) return <Loading />;
  if (segmentation.error) return <ErrorBox error={segmentation.error} />;

  if (!segmentation.data) return <AddSegmentation editionId={id} onAdded={refresh} />;

  return (
    <div className="flex flex-col gap-6">
      <Card
        title="Segmentation"
        actions={
          <ConfirmDelete
            label="Delete segmentation"
            what="this edition's segmentation"
            onDelete={() =>
              unwrap(library.DELETE("/v2/editions/{edition_id}/segmentation", { params: { path: { edition_id: id } } }))
            }
            onDone={refresh}
          >
            <p>All its segments are deleted, with their tags and the alignments that use them.</p>
          </ConfirmDelete>
        }
      >
        <div className="flex flex-wrap gap-6 text-sm">
          <span>
            ID <Id value={segmentation.data.id} />
          </span>
          {segmentation.data.metadata?.name && <span>Name: {segmentation.data.metadata.name}</span>}
        </div>
      </Card>
      <SegmentsList editionId={id} />
    </div>
  );
}

function SegmentsList({ editionId }: { editionId: string }) {
  const [offset, setOffset] = useState(0);
  const content = useEditionContent(editionId);
  const segments = useQuery({
    queryKey: ["segments", editionId, offset],
    queryFn: () =>
      unwrap(
        library.GET("/v2/editions/{edition_id}/segmentation/segments", {
          params: { path: { edition_id: editionId }, query: { limit: LIMIT, offset } },
        }),
      ),
    placeholderData: keepPreviousData,
  });

  // Split the content into code points once, to cut out each segment's text.
  const chars = useMemo(() => (content.data ? Array.from(content.data) : null), [content.data]);

  return (
    <Card title="Segments">
      {segments.isPending && <Loading />}
      <ErrorBox error={segments.error} />
      {segments.data?.items.length === 0 && <Empty>No segments.</Empty>}
      {!!segments.data?.items.length && (
        <Table head={["#", "Ref.", "Type", "Span", "Text", ""]}>
          {segments.data.items.map((s, i) => {
            const start = s.lines[0].start;
            const end = s.lines.at(-1)!.end;
            return (
              <tr key={s.id}>
                <Td className="text-zinc-500">{offset + i + 1}</Td>
                <Td className="font-mono text-xs">{s.reference}</Td>
                <Td>
                  <Badge>{s.type ?? "paragraph"}</Badge>
                </Td>
                <Td className="font-mono text-xs whitespace-nowrap text-zinc-600">
                  {start}–{end}
                  {s.lines.length > 1 && <span className="text-zinc-400"> · {s.lines.length} lines</span>}
                </Td>
                <Td className="max-w-xl">
                  <span className="line-clamp-3 whitespace-pre-wrap">
                    {chars ? chars.slice(start, end).join("") : "…"}
                  </span>
                </Td>
                <Td className="text-right">
                  <Link href={`/segments/${s.id}`} className="text-sm text-blue-700 hover:underline">
                    Open
                  </Link>
                </Td>
              </tr>
            );
          })}
        </Table>
      )}
      {segments.data && (
        <Pager
          offset={offset}
          limit={LIMIT}
          count={segments.data.items.length}
          hasMore={segments.data.has_more}
          onChange={setOffset}
        />
      )}
    </Card>
  );
}

type Choice = SegmentMode | "json";

function AddSegmentation({ editionId, onAdded }: { editionId: string; onAdded: () => void }) {
  const toast = useToast();
  const content = useEditionContent(editionId);
  const [choice, setChoice] = useState<Choice>("paragraph");
  const [name, setName] = useState("");
  const [json, setJson] = useState("");

  const preview = useMemo(
    () => (content.data && choice !== "json" ? generateSegments(content.data, choice) : null),
    [content.data, choice],
  );

  const add = useMutation({
    mutationFn: () => {
      let body: SegmentationInput;
      if (choice === "json") {
        const parsed = parseJson<SegmentationInput>(json);
        if (!parsed.ok) throw new Error(`JSON: ${parsed.error}`);
        body = parsed.value;
      } else {
        body = { segments: preview! };
      }
      if (name.trim()) body = { ...body, metadata: { name: name.trim() } };
      return unwrap(
        library.POST("/v2/editions/{edition_id}/segmentation", { params: { path: { edition_id: editionId } }, body }),
      );
    },
    onSuccess: () => {
      toast("Segmentation added");
      onAdded();
    },
  });

  return (
    <Card title="Add segmentation">
      <div className="flex flex-col gap-4">
        <p className="text-sm text-zinc-600">
          This edition has no segmentation yet. Segments are the units used for alignment, search and tags; they
          must cover the content with no gaps.
        </p>
        <Field label="How to split">
          <Select value={choice} onChange={(e) => setChoice(e.target.value as Choice)}>
            <option value="paragraph">One segment per paragraph (blank-line separated)</option>
            <option value="line">One segment per line</option>
            <option value="json">Custom (JSON)</option>
          </Select>
        </Field>
        {preview && <p className="text-sm text-zinc-600">{preview.length.toLocaleString()} segments will be created.</p>}
        {choice === "json" && (
          <Field label="Segmentation JSON" hint='{"segments": [{"lines": [{"start": 0, "end": 120}], "type": "verse", "reference": "1"}]}'>
            <JsonField value={json} onChange={setJson} />
          </Field>
        )}
        <Field label="Name (optional)">
          <Input value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <ErrorBox error={content.error ?? add.error} />
        <div>
          <Button
            variant="primary"
            disabled={add.isPending || (choice !== "json" && !preview?.length) || (choice === "json" && !json.trim())}
            onClick={() => add.mutate()}
          >
            {add.isPending ? "Adding…" : "Add segmentation"}
          </Button>
        </div>
      </div>
    </Card>
  );
}
