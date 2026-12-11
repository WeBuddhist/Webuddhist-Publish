"use client";

import Link from "next/link";
import { useState } from "react";
import { useParams } from "next/navigation";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { unwrap } from "@/lib/api";
import { library } from "@/lib/library/client";
import type { components } from "@/lib/library/schema";
import { ConfirmDelete } from "@/components/confirm-delete";
import { EditionPicker } from "@/components/edition-picker";
import { editionLabel } from "@/components/edition-label";
import { Modal } from "@/components/modal";
import { Pager } from "@/components/pager";
import { TextLink } from "@/components/refs";
import { SegmentText } from "@/components/segment-text";
import { useToast } from "@/components/toast";
import { Badge, Button, Card, Empty, ErrorBox, Field, FormActions, Id, Loading, Table, Td, Textarea } from "@/components/ui";

type S = components["schemas"];
type Pair = S["SegmentAlignmentPairInput"];
type Alignment = S["EditionAlignmentOutput"];

const PAIRS_LIMIT = 50;
const MAX_PAGE = 500;

/** Every segment reference of an edition, in order (segments without one are skipped). */
async function allReferences(editionId: string): Promise<string[]> {
  const refs: string[] = [];
  for (let offset = 0; ; offset += MAX_PAGE) {
    const page = await unwrap(
      library.GET("/v2/editions/{edition_id}/segmentation/segments", {
        params: { path: { edition_id: editionId }, query: { limit: MAX_PAGE, offset } },
      }),
    );
    for (const s of page.items) if (s.reference) refs.push(s.reference);
    if (!page.has_more) return refs;
  }
}

/** Every existing pair between two editions. */
async function allPairs(source: string, target: string): Promise<Pair[]> {
  const pairs: Pair[] = [];
  for (let offset = 0; ; offset += MAX_PAGE) {
    const page = await unwrap(
      library.GET("/v2/editions/{source_edition_id}/alignments/{target_edition_id}", {
        params: { path: { source_edition_id: source, target_edition_id: target }, query: { limit: MAX_PAGE, offset } },
      }),
    );
    for (const p of page.items) {
      if (p.source_segment.reference && p.target_segment.reference) {
        pairs.push({
          source_segment_reference: p.source_segment.reference,
          target_segment_reference: p.target_segment.reference,
        });
      }
    }
    if (!page.has_more) return pairs;
  }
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
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<{ source: string; target: string | null } | null>(null);
  const [viewing, setViewing] = useState<Alignment | null>(null);

  const alignments = useQuery({
    queryKey: ["alignments", id],
    queryFn: () =>
      unwrap(library.GET("/v2/editions/{edition_id}/alignments", { params: { path: { edition_id: id } } })),
  });
  const related = useQuery({
    queryKey: ["editions", "related", id],
    queryFn: () => unwrap(library.GET("/v2/editions/{edition_id}/related", { params: { path: { edition_id: id } } })),
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["alignments"] });
    queryClient.invalidateQueries({ queryKey: ["editions", "related"] });
  };

  return (
    <div className="flex flex-col gap-6">
      <Card
        title={alignments.data ? `Alignments (${alignments.data.length})` : "Alignments"}
        actions={
          <Button size="sm" onClick={() => setEditing({ source: id, target: null })}>
            + Align with another edition
          </Button>
        }
      >
        <p className="mb-3 text-xs text-zinc-500">
          An alignment pairs segments of two editions (for example a text and its translation) by their segment
          references.
        </p>
        {alignments.isPending && <Loading />}
        <ErrorBox error={alignments.error} />
        {alignments.data?.length === 0 && <Empty>This edition isn&apos;t aligned with any other edition.</Empty>}
        {!!alignments.data?.length && (
          <Table head={["Source", "", "Target", ""]}>
            {alignments.data.map((a) => (
              <tr key={`${a.aligned_edition_id}-${a.target_edition_id}`}>
                <Td>
                  <EditionCell editionId={a.aligned_edition_id} textId={a.aligned_text_id} current={id} />
                </Td>
                <Td className="text-zinc-400">→</Td>
                <Td>
                  <EditionCell editionId={a.target_edition_id} textId={a.target_text_id} current={id} />
                </Td>
                <Td className="text-right whitespace-nowrap">
                  <Button size="sm" variant="ghost" onClick={() => setViewing(a)}>
                    View pairs
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setEditing({ source: a.aligned_edition_id, target: a.target_edition_id })}
                  >
                    Edit pairs
                  </Button>
                  <ConfirmDelete
                    what="this alignment and all its segment pairs"
                    onDelete={() =>
                      unwrap(
                        library.DELETE("/v2/editions/{source_edition_id}/alignments/{target_edition_id}", {
                          params: {
                            path: { source_edition_id: a.aligned_edition_id, target_edition_id: a.target_edition_id },
                          },
                        }),
                      )
                    }
                    onDone={refresh}
                  />
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      <Card title={related.data ? `Related editions (${related.data.length})` : "Related editions"}>
        <p className="mb-3 text-xs text-zinc-500">Editions connected to this one through alignments, directly or indirectly.</p>
        {related.isPending && <Loading />}
        <ErrorBox error={related.error} />
        {related.data?.length === 0 && <Empty>No related editions.</Empty>}
        {!!related.data?.length && (
          <Table head={["Text", "Edition", "ID"]}>
            {related.data.map((e) => (
              <tr key={e.id}>
                <Td>
                  <TextLink id={e.text_id} />
                </Td>
                <Td>
                  <Link href={`/editions/${e.id}/alignments`} className="text-blue-700 hover:underline">
                    {editionLabel(e)}
                  </Link>
                </Td>
                <Td>
                  <Id value={e.id} />
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      <Modal open={!!viewing} onClose={() => setViewing(null)} title="Aligned segment pairs" wide>
        {viewing && <PairsView source={viewing.aligned_edition_id} target={viewing.target_edition_id} />}
      </Modal>
      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing?.target ? "Edit segment pairs" : "Align with another edition"}
        wide
      >
        {editing && <AlignmentForm initial={editing} current={id} onClose={() => setEditing(null)} onSaved={refresh} />}
      </Modal>
    </div>
  );
}

function EditionCell({ editionId, textId, current }: { editionId: string; textId: string; current: string }) {
  return (
    <div className="flex flex-col">
      <TextLink id={textId} />
      <span className="flex items-center gap-2">
        <Link href={`/editions/${editionId}/alignments`} className="font-mono text-xs text-zinc-500 hover:underline">
          {editionId}
        </Link>
        {editionId === current && <Badge tone="green">this edition</Badge>}
      </span>
    </div>
  );
}

function PairsView({ source, target }: { source: string; target: string }) {
  const [offset, setOffset] = useState(0);
  const pairs = useQuery({
    queryKey: ["alignments", "pairs", source, target, offset],
    queryFn: () =>
      unwrap(
        library.GET("/v2/editions/{source_edition_id}/alignments/{target_edition_id}", {
          params: {
            path: { source_edition_id: source, target_edition_id: target },
            query: { limit: PAIRS_LIMIT, offset },
          },
        }),
      ),
    placeholderData: keepPreviousData,
  });
  if (pairs.isPending) return <Loading />;
  if (pairs.error) return <ErrorBox error={pairs.error} />;
  return (
    <>
      {pairs.data.items.length === 0 && <Empty>No pairs.</Empty>}
      <Table head={["Source", "Target"]}>
        {pairs.data.items.map((p) => (
          <tr key={`${p.source_segment.id}-${p.target_segment.id}`}>
            <Td className="w-1/2">
              <span className="font-mono text-xs text-zinc-500">{p.source_segment.reference}</span>
              <div>
                <SegmentText id={p.source_segment.id} />
              </div>
            </Td>
            <Td className="w-1/2">
              <span className="font-mono text-xs text-zinc-500">{p.target_segment.reference}</span>
              <div>
                <SegmentText id={p.target_segment.id} />
              </div>
            </Td>
          </tr>
        ))}
      </Table>
      <Pager
        offset={offset}
        limit={PAIRS_LIMIT}
        count={pairs.data.items.length}
        hasMore={pairs.data.has_more}
        onChange={setOffset}
      />
    </>
  );
}

function AlignmentForm({
  initial,
  current,
  onClose,
  onSaved,
}: {
  initial: { source: string; target: string | null };
  current: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const isEdit = initial.target !== null;
  const [target, setTarget] = useState<string | null>(initial.target);
  const source = initial.source;
  const [text, setText] = useState("");
  const [loadedExisting, setLoadedExisting] = useState(false);

  const existing = useQuery({
    queryKey: ["alignments", "all-pairs", source, initial.target],
    queryFn: () => allPairs(source, initial.target!),
    enabled: isEdit,
  });
  if (isEdit && existing.data && !loadedExisting) {
    setText(pairsToText(existing.data));
    setLoadedExisting(true);
  }

  const match = useMutation({
    mutationFn: async () => {
      const [sourceRefs, targetRefs] = await Promise.all([allReferences(source), allReferences(target!)]);
      const targetSet = new Set(targetRefs);
      return sourceRefs.filter((r) => targetSet.has(r)).map((r) => ({ source_segment_reference: r, target_segment_reference: r }));
    },
    onSuccess: (pairs) => {
      setText(pairsToText(pairs));
      toast(`${pairs.length} matching references found`);
    },
  });

  const parsed = textToPairs(text);

  const save = useMutation({
    mutationFn: () =>
      unwrap(
        library.PUT("/v2/editions/{source_edition_id}/alignments/{target_edition_id}", {
          params: { path: { source_edition_id: source, target_edition_id: target! } },
          body: { alignments: parsed.pairs },
        }),
      ),
    onSuccess: () => {
      toast("Alignment saved");
      onSaved();
      onClose();
    },
  });

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      {!isEdit && (
        <Field label="Target edition" required hint="This edition is the source; pick the edition to align it with.">
          <EditionPicker value={target} onChange={setTarget} exclude={current} />
        </Field>
      )}
      <Field
        label="Segment pairs"
        required
        hint="One pair per line: source reference, then target reference (separated by a tab, comma or space). Saving replaces all pairs between these two editions."
      >
        <div className="mb-2">
          <Button size="sm" disabled={!target || match.isPending} onClick={() => match.mutate()}>
            {match.isPending ? "Matching…" : "Pair segments with the same reference"}
          </Button>
        </div>
        {isEdit && existing.isPending && <Loading label="Loading existing pairs…" />}
        <Textarea className="min-h-64 font-mono text-xs" value={text} onChange={(e) => setText(e.target.value)} />
      </Field>
      <p className="text-sm text-zinc-600">
        {parsed.pairs.length} pairs
        {parsed.bad.length > 0 && (
          <span className="text-red-700"> · lines {parsed.bad.slice(0, 10).join(", ")} aren&apos;t two references</span>
        )}
      </p>
      <ErrorBox error={match.error ?? existing.error ?? save.error} />
      <FormActions
        onCancel={onClose}
        submitLabel="Save alignment"
        pending={save.isPending}
        disabled={!target || parsed.pairs.length === 0 || parsed.bad.length > 0}
      />
    </form>
  );
}
