"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { keepPreviousData, useMutation } from "@tanstack/react-query";
import { api, library } from "@/lib/library/client";
import type { components } from "@/lib/library/schema";
import { canAnnotate } from "@/lib/editions";
import { useEdition, useEditionContent, useSegmentations } from "@/lib/queries";
import { generateSegments, type SegmentMode } from "@/lib/text-ops";
import { ConfirmDelete } from "@/components/confirm-delete";
import { JsonField } from "@/components/json-field";
import { Pager } from "@/components/pager";
import { QueryTable } from "@/components/query-table";
import { useToast } from "@/components/toast";
import { Badge, Button, Card, Empty, ErrorBox, Field, Id, Input, Loading, Select, Td } from "@/components/ui";

type Segmentation = components["schemas"]["SegmentationOutput"];
type SegmentationInput = components["schemas"]["SegmentationInput"];

const LIMIT = 50;

export default function SegmentsPage() {
  const { id } = useParams<{ id: string }>();
  const edition = useEdition(id).data;
  const editable = canAnnotate(edition);
  const segmentations = useSegmentations(id);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  if (segmentations.isPending) return <Loading />;
  if (segmentations.error) return <ErrorBox error={segmentations.error} />;

  // The default one is the first.
  const selected = segmentations.data.find((s) => s.id === selectedId) ?? segmentations.data.at(0);

  return (
    <div className="flex flex-col gap-6">
      {edition?.excerpt_of && !selected && <Empty>The source edition has no default segmentation.</Empty>}
      {editable && !segmentations.data[0]?.is_default && <AddSegmentation editionId={id} />}
      {selected && (
        <SegmentationCard segmentation={selected} editable={editable}>
          {segmentations.data.length > 1 && (
            <Select
              aria-label="Segmentation"
              className="w-auto"
              value={selected.id}
              onChange={(e) => setSelectedId(e.target.value)}
            >
              {segmentations.data.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.metadata?.name ?? s.id}
                  {s.is_default && " (default)"}
                </option>
              ))}
            </Select>
          )}
        </SegmentationCard>
      )}
      {selected && <SegmentsList key={selected.id} segmentationId={selected.id} />}
    </div>
  );
}

function SegmentationCard({
  segmentation,
  editable,
  children,
}: {
  segmentation: Segmentation;
  editable: boolean;
  children: React.ReactNode;
}) {
  const params = { path: { segmentation_id: segmentation.id } };
  return (
    <Card
      title="Segmentation"
      actions={
        editable && (
          <ConfirmDelete
            label="Delete segmentation"
            what="this segmentation"
            onDelete={() => library.DELETE("/v2/segmentations/{segmentation_id}", { params })}
          >
            <p>All its segments are deleted, with their tags and the alignments that use them.</p>
          </ConfirmDelete>
        )
      }
    >
      <div className="flex flex-wrap items-center gap-6 text-sm">
        {children}
        <span>
          ID <Id value={segmentation.id} />
        </span>
        {segmentation.metadata?.name && <span>Name: {segmentation.metadata.name}</span>}
      </div>
    </Card>
  );
}

function SegmentsList({ segmentationId }: { segmentationId: string }) {
  const [offset, setOffset] = useState(0);
  const segments = api.useQuery(
    "get",
    "/v2/segmentations/{segmentation_id}/segments",
    { params: { path: { segmentation_id: segmentationId }, query: { limit: LIMIT, offset } } },
    { placeholderData: keepPreviousData },
  );

  return (
    <Card title="Segments">
      <QueryTable
        query={segments}
        items={segments.data?.items}
        head={["#", "Ref.", "Type", "Span", "Text", ""]}
        empty="No segments."
      >
        {(s, i) => (
          <tr key={s.id}>
            <Td className="text-zinc-500">{offset + i + 1}</Td>
            <Td className="font-mono text-xs">{s.reference}</Td>
            <Td>
              <Badge>{s.type}</Badge>
            </Td>
            <Td className="font-mono text-xs whitespace-nowrap text-zinc-600">
              {s.lines[0].start}–{s.lines.at(-1)!.end}
              {s.lines.length > 1 && <span className="text-zinc-400"> · {s.lines.length} lines</span>}
            </Td>
            <Td className="max-w-xl">
              <span className="line-clamp-3 whitespace-pre-wrap">{s.text_lines.join("")}</span>
            </Td>
            <Td className="text-right">
              <Link href={`/segments/${s.id}`} className="text-sm text-blue-700 hover:underline">
                Open
              </Link>
            </Td>
          </tr>
        )}
      </QueryTable>
      <Pager page={segments.data} offset={offset} limit={LIMIT} onChange={setOffset} />
    </Card>
  );
}

type Choice = SegmentMode | "json";

/** Adds the default segmentation. */
function AddSegmentation({ editionId }: { editionId: string }) {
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
      const segmentation: SegmentationInput = choice === "json" ? JSON.parse(json) : { segments: preview! };
      const metadata = name.trim() ? { name: name.trim() } : segmentation.metadata;
      return library.POST("/v2/editions/{edition_id}/segmentations", {
        params: { path: { edition_id: editionId } },
        body: { ...segmentation, metadata, is_default: true },
      });
    },
    onSuccess: () => toast("Segmentation added"),
  });

  return (
    <Card title="Add segmentation">
      <div className="flex flex-col gap-4">
        <p className="text-sm text-zinc-600">
          This edition has no default segmentation yet. Its segments are the units used for alignment, search and tags;
          they must cover the content with no gaps.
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
