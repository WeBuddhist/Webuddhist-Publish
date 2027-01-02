"use client";

import Link from "next/link";
import { useState } from "react";
import { useParams } from "next/navigation";
import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import { readAll, unwrap } from "@/lib/api";
import { api, library } from "@/lib/library/client";
import type { components } from "@/lib/library/schema";
import { canAlign } from "@/lib/editions";
import { useEdition, useSegmentations, useTexts } from "@/lib/queries";
import { belongsTo } from "@/lib/texts";
import { ConfirmDelete } from "@/components/confirm-delete";
import { EditionPicker } from "@/components/edition-picker";
import { Modal } from "@/components/modal";
import { Pager } from "@/components/pager";
import { QueryTable } from "@/components/query-table";
import { TextLink } from "@/components/refs";
import { useToast } from "@/components/toast";
import { Badge, Button, Card, ErrorBox, Field, FormActions, Loading, Td, Textarea } from "@/components/ui";

type S = components["schemas"];
type Pair = S["SegmentAlignmentPairInput"];
type Alignment = S["EditionAlignmentOutput"];

const PAIRS_LIMIT = 50;
const MAX_PAGE = 500;

const pairPath = (source: string, target: string) => ({
  source_segmentation_id: source,
  target_segmentation_id: target,
});

/** Every segment reference of a segmentation, in order (segments without one are skipped). */
async function allReferences(segmentationId: string): Promise<string[]> {
  const path = { segmentation_id: segmentationId };
  const segments = await readAll(MAX_PAGE, (query) =>
    unwrap(library.GET("/v2/segmentations/{segmentation_id}/segments", { params: { path, query } })),
  );
  return segments.flatMap((s) => s.reference ?? []);
}

/** Every existing pair between two segmentations. */
async function allPairs(source: string, target: string): Promise<Pair[]> {
  const path = pairPath(source, target);
  const pairs = await readAll(MAX_PAGE, (query) =>
    unwrap(
      library.GET("/v2/segmentations/{source_segmentation_id}/alignments/{target_segmentation_id}", {
        params: { path, query },
      }),
    ),
  );
  return pairs.map((p) => {
    if (!p.source_segment.reference || !p.target_segment.reference) {
      // Saving replaces all pairs, so it would delete those that the form can't show.
      throw new Error("Some of these segments have no reference, so the pairs can't be edited here.");
    }
    return {
      source_segment_reference: p.source_segment.reference,
      target_segment_reference: p.target_segment.reference,
    };
  });
}

const pairsToText = (pairs: Pair[]) =>
  pairs.map((p) => `${p.source_segment_reference}\t${p.target_segment_reference}`).join("\n");

/** One pair per line: "source target", separated by a tab, comma, arrow or spaces. */
function textToPairs(text: string): { pairs: Pair[]; bad: number[] } {
  const pairs: Pair[] = [];
  const bad: number[] = [];
  text.split("\n").forEach((line, i) => {
    if (!line.trim()) return;
    const parts = line.split(/\s*(?:\t|,|->|→|\s)\s*/).filter(Boolean);
    if (parts.length === 2) pairs.push({ source_segment_reference: parts[0], target_segment_reference: parts[1] });
    else bad.push(i + 1);
  });
  return { pairs, bad };
}

export default function AlignmentsPage() {
  const { id } = useParams<{ id: string }>();
  const [editing, setEditing] = useState<{ source: string; target: string | null } | null>(null);
  const [viewing, setViewing] = useState<Alignment | null>(null);

  const edition = useEdition(id);
  const segmentations = useSegmentations(id);
  const defaultSegmentation = segmentations.data?.find((s) => s.is_default);
  const segmentationIds = segmentations.data?.map((s) => s.id);
  const alignments = useQuery({
    queryKey: ["alignments", segmentationIds],
    queryFn: async () => {
      const lists = await Promise.all(
        segmentationIds!.map((segmentation_id) =>
          unwrap(
            library.GET("/v2/segmentations/{segmentation_id}/alignments", { params: { path: { segmentation_id } } }),
          ),
        ),
      );
      return lists.flat();
    },
    enabled: !!segmentationIds,
  });
  const texts = useTexts([...new Set(alignments.data?.flatMap((a) => [a.source_text_id, a.target_text_id]))]);

  return (
    <div className="flex flex-col gap-6">
      <Card
        title={alignments.data ? `Alignments (${alignments.data.length})` : "Alignments"}
        actions={
          defaultSegmentation &&
          canAlign(edition.data) && (
            <Button size="sm" onClick={() => setEditing({ source: defaultSegmentation.id, target: null })}>
              + Align with another edition
            </Button>
          )
        }
      >
        <p className="mb-3 text-xs text-zinc-500">
          An alignment pairs segments of two editions (for example a text and its translation) by their segment
          references.
        </p>
        <QueryTable
          query={segmentationIds ? alignments : segmentations}
          items={alignments.data}
          head={["Source", "", "Target", ""]}
          empty="This edition isn't aligned with any other edition."
        >
          {(a) => (
            <tr key={`${a.source_segmentation_id}-${a.target_segmentation_id}`}>
              <Td>
                <EditionCell
                  editionId={a.source_edition_id}
                  segmentationId={a.source_segmentation_id}
                  text={<TextLink id={a.source_text_id} title={texts.data?.get(a.source_text_id)?.title} />}
                  current={id}
                />
              </Td>
              <Td className="text-zinc-400">→</Td>
              <Td>
                <EditionCell
                  editionId={a.target_edition_id}
                  segmentationId={a.target_segmentation_id}
                  text={<TextLink id={a.target_text_id} title={texts.data?.get(a.target_text_id)?.title} />}
                  current={id}
                />
              </Td>
              <Td className="text-right whitespace-nowrap">
                <Button size="sm" variant="ghost" onClick={() => setViewing(a)}>
                  View pairs
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setEditing({ source: a.source_segmentation_id, target: a.target_segmentation_id })}
                >
                  Edit pairs
                </Button>
                <ConfirmDelete
                  what="this alignment and all its segment pairs"
                  onDelete={() =>
                    library.DELETE("/v2/segmentations/{source_segmentation_id}/alignments/{target_segmentation_id}", {
                      params: { path: pairPath(a.source_segmentation_id, a.target_segmentation_id) },
                    })
                  }
                />
              </Td>
            </tr>
          )}
        </QueryTable>
      </Card>

      <RelatedTexts editionId={id} />

      <Modal open={!!viewing} onClose={() => setViewing(null)} title="Aligned segment pairs" wide>
        {viewing && <PairsView source={viewing.source_segmentation_id} target={viewing.target_segmentation_id} />}
      </Modal>
      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing?.target ? "Edit segment pairs" : "Align with another edition"}
        wide
      >
        {editing && <AlignmentForm initial={editing} current={id} onClose={() => setEditing(null)} />}
      </Modal>
    </div>
  );
}

/** The other texts of the same work, its commentaries and root texts, to find editions to align with. */
function RelatedTexts({ editionId }: { editionId: string }) {
  const textId = useEdition(editionId).data?.text_id;
  const related = useQuery({
    queryKey: ["texts", "related", textId],
    queryFn: () =>
      readAll(100, (query) =>
        unwrap(library.GET("/v2/texts/{text_id}/related", { params: { path: { text_id: textId! }, query } })),
      ),
    enabled: !!textId,
  });
  return (
    <Card title={related.data ? `Related texts (${related.data.length})` : "Related texts"}>
      <p className="mb-3 text-xs text-zinc-500">
        Translations of the same work, its commentaries, and the root texts that it comments on.
      </p>
      <QueryTable
        query={related}
        items={related.data}
        head={["Text", "Language", "Relation", "Editions"]}
        empty="No related texts."
      >
        {(t) => (
          <tr key={t.id}>
            <Td>
              <TextLink id={t.id} title={t.title} />
            </Td>
            <Td className="font-mono text-xs">{t.language}</Td>
            <Td>
              <Badge>{t.relation}</Badge>
            </Td>
            <Td>
              {t.editions.map((e) => (
                <Link
                  key={e}
                  href={`/editions/${e}/alignments`}
                  className="block font-mono text-xs text-blue-700 hover:underline"
                >
                  {e}
                </Link>
              ))}
            </Td>
          </tr>
        )}
      </QueryTable>
    </Card>
  );
}

function EditionCell({
  editionId,
  segmentationId,
  text,
  current,
}: {
  editionId: string;
  segmentationId: string;
  text: React.ReactNode;
  current: string;
}) {
  return (
    <div className="flex flex-col">
      {text}
      <span className="flex items-center gap-2">
        <Link href={`/editions/${editionId}/alignments`} className="font-mono text-xs text-zinc-500 hover:underline">
          {editionId}
        </Link>
        {editionId === current && <Badge tone="green">this edition</Badge>}
      </span>
      <span className="font-mono text-xs text-zinc-400">segmentation {segmentationId}</span>
    </div>
  );
}

function PairsView({ source, target }: { source: string; target: string }) {
  const [offset, setOffset] = useState(0);
  const pairs = api.useQuery(
    "get",
    "/v2/segmentations/{source_segmentation_id}/alignments/{target_segmentation_id}",
    { params: { path: pairPath(source, target), query: { limit: PAIRS_LIMIT, offset } } },
    { placeholderData: keepPreviousData },
  );
  return (
    <>
      <QueryTable query={pairs} items={pairs.data?.items} head={["Source", "Target"]} empty="No pairs.">
        {(p) => (
          <tr key={`${p.source_segment.id}-${p.target_segment.id}`}>
            <SegmentCell segment={p.source_segment} />
            <SegmentCell segment={p.target_segment} />
          </tr>
        )}
      </QueryTable>
      <Pager page={pairs.data} offset={offset} limit={PAIRS_LIMIT} onChange={setOffset} />
    </>
  );
}

function SegmentCell({ segment }: { segment: { reference?: string | null; text_lines: string[] } }) {
  return (
    <Td className="w-1/2">
      <span className="font-mono text-xs text-zinc-500">{segment.reference}</span>
      <div className="line-clamp-3 whitespace-pre-wrap">{segment.text_lines.join("")}</div>
    </Td>
  );
}

function AlignmentForm({
  initial,
  current,
  onClose,
}: {
  initial: { source: string; target: string | null };
  current: string;
  onClose: () => void;
}) {
  const toast = useToast();
  const isEdit = initial.target !== null;
  const [picked, setPicked] = useState<string | null>(null);
  const pickedSegmentations = useSegmentations(picked);
  const pickedSegmentation = pickedSegmentations.data?.find((s) => s.is_default)?.id;
  const textId = useEdition(current).data?.text_id;
  const pickedTextId = useEdition(picked).data?.text_id;
  // The library refuses an alignment from a text to its own translation or commentary.
  const pickedIsSource = useQuery({
    queryKey: ["texts", "belongs-to", pickedTextId, textId],
    queryFn: () =>
      belongsTo(pickedTextId!, textId!, (text_id) =>
        unwrap(library.GET("/v2/texts/{text_id}", { params: { path: { text_id } } })),
      ),
    enabled: !!pickedTextId && !!textId,
  });
  const [source, target] = pickedIsSource.data
    ? [pickedSegmentation, initial.source]
    : [initial.source, initial.target ?? pickedSegmentation];
  const canPair = isEdit || (!!pickedSegmentation && pickedIsSource.isSuccess);
  const [text, setText] = useState("");
  const [loadedExisting, setLoadedExisting] = useState(false);

  const existing = useQuery({
    queryKey: ["alignments", "all-pairs", initial.source, initial.target],
    queryFn: () => allPairs(initial.source, initial.target!),
    enabled: isEdit,
  });
  if (isEdit && existing.data && !loadedExisting) {
    setText(pairsToText(existing.data));
    setLoadedExisting(true);
  }

  const match = useMutation({
    mutationFn: async () => {
      const [sourceRefs, targetRefs] = await Promise.all([allReferences(source!), allReferences(target!)]);
      const targetSet = new Set(targetRefs);
      return sourceRefs
        .filter((r) => targetSet.has(r))
        .map((r) => ({ source_segment_reference: r, target_segment_reference: r }));
    },
    onSuccess: (pairs) => {
      setText(pairsToText(pairs));
      toast(`${pairs.length} matching references found`);
    },
    meta: { readOnly: true },
  });

  const parsed = textToPairs(text);

  const save = api.useMutation(
    "put",
    "/v2/segmentations/{source_segmentation_id}/alignments/{target_segmentation_id}",
    {
      onSuccess: () => {
        toast("Alignment saved");
        onClose();
      },
    },
  );

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate({ params: { path: pairPath(source!, target!) }, body: { alignments: parsed.pairs } });
      }}
    >
      {!isEdit && (
        <Field
          label="Edition to align with"
          required
          hint="A translation or commentary is the source, and the text it belongs to is the target. Otherwise this edition is the source."
        >
          <EditionPicker value={picked} onChange={setPicked} exclude={current} />
        </Field>
      )}
      {pickedSegmentations.data && !pickedSegmentation && (
        <p className="text-sm text-amber-800">
          This edition has no default segmentation, so it can&apos;t be aligned yet.
        </p>
      )}
      <div>
        <Button size="sm" disabled={!canPair || match.isPending} onClick={() => match.mutate()}>
          {match.isPending ? "Matching…" : "Pair segments with the same reference"}
        </Button>
      </div>
      {isEdit && existing.isPending && <Loading label="Loading existing pairs…" />}
      <Field
        label="Segment pairs"
        required
        hint="One pair per line: source reference, then target reference (separated by a tab, comma or space). Saving replaces all pairs between these two segmentations."
      >
        <Textarea className="min-h-64 font-mono text-xs" value={text} onChange={(e) => setText(e.target.value)} />
      </Field>
      <p className="text-sm text-zinc-600">
        {parsed.pairs.length} pairs
        {parsed.bad.length > 0 && (
          <span className="text-red-700"> · lines {parsed.bad.slice(0, 10).join(", ")} aren&apos;t two references</span>
        )}
      </p>
      <ErrorBox
        error={pickedSegmentations.error ?? pickedIsSource.error ?? match.error ?? existing.error ?? save.error}
      />
      <FormActions
        onCancel={onClose}
        submitLabel="Save alignment"
        pending={save.isPending}
        disabled={!canPair || parsed.pairs.length === 0 || parsed.bad.length > 0}
      />
    </form>
  );
}
