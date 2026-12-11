"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { errorText, unwrap } from "@/lib/api";
import { library } from "@/lib/library/client";
import { useEdition, useEditionContent } from "@/lib/queries";
import { cpLength, describeOperation, diffOperation } from "@/lib/text-ops";
import { ConfirmDelete } from "@/components/confirm-delete";
import { TextLink } from "@/components/refs";
import { useToast } from "@/components/toast";
import { Button, Card, DefinitionList, ErrorBox, Id, Loading, Textarea } from "@/components/ui";

export default function EditionOverviewPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const edition = useEdition(id);
  if (!edition.data) return null; // the layout shows loading and errors
  const e = edition.data;

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-6 lg:grid-cols-[1fr_auto]">
        <Card title="Metadata">
          <DefinitionList
            items={[
              ["ID", <Id key="id" value={e.id} />],
              ["Text", <TextLink key="t" id={e.text_id} />],
              ["Type", e.type],
              ["Source", e.source],
              [
                "Incipit title",
                e.incipit_title ? Object.entries(e.incipit_title).map(([l, v]) => `${v} (${l})`).join(" · ") : null,
              ],
              [
                "Alt. incipit titles",
                e.alt_incipit_titles?.length
                  ? e.alt_incipit_titles.map((t) => Object.values(t).join(" · ")).join(" / ")
                  : null,
              ],
              ["Colophon", e.colophon ? <span className="whitespace-pre-line">{e.colophon}</span> : null],
              ["BDRC", e.bdrc],
              ["Wikidata", e.wiki],
              [
                "Excerpt of",
                e.excerpt_of ? (
                  <a key="x" href={`/editions/${e.excerpt_of.edition_id}`} className="text-blue-700 hover:underline">
                    {e.excerpt_of.edition_id} ({e.excerpt_of.spans.length} spans)
                  </a>
                ) : null,
              ],
            ]}
          />
          <p className="mt-4 text-xs text-zinc-500">
            The library has no endpoint to change edition metadata; only the content can be edited.
          </p>
        </Card>
        <Card title="Actions" className="lg:w-64">
          <div className="flex flex-col items-start gap-2">
            <DownloadButton editionId={id} />
            <ConfirmDelete
              size="md"
              label="Delete edition"
              what="this edition"
              onDelete={() =>
                unwrap(library.DELETE("/v2/editions/{edition_id}", { params: { path: { edition_id: id } } }))
              }
              onDone={() => router.push(`/texts/${e.text_id}`)}
            >
              <p>Its segmentation, annotations and alignments are deleted with it.</p>
            </ConfirmDelete>
          </div>
        </Card>
      </div>
      {e.excerpt_of ? (
        <Card title="Content">
          <p className="text-sm text-zinc-600">
            An excerpt&apos;s content comes from the spans of its source edition, so it can&apos;t be edited here.
          </p>
          <ContentViewer editionId={id} />
        </Card>
      ) : (
        <ContentEditor editionId={id} />
      )}
    </div>
  );
}

function DownloadButton({ editionId }: { editionId: string }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          const { url } = await unwrap(
            library.GET("/v2/editions/{edition_id}/content/url", { params: { path: { edition_id: editionId } } }),
          );
          window.open(url, "_blank", "noopener");
        } catch (err) {
          toast(errorText(err), "error");
        } finally {
          setBusy(false);
        }
      }}
    >
      Open content file
    </Button>
  );
}

function ContentViewer({ editionId }: { editionId: string }) {
  const content = useEditionContent(editionId);
  if (content.isPending) return <Loading />;
  if (content.error) return <ErrorBox error={content.error} />;
  return (
    <pre className="mt-3 max-h-[60vh] overflow-auto rounded-md bg-zinc-50 p-3 text-sm whitespace-pre-wrap">
      {content.data}
    </pre>
  );
}

function ContentEditor({ editionId }: { editionId: string }) {
  const content = useEditionContent(editionId);
  if (content.isPending) return <Card title="Content"><Loading /></Card>;
  if (content.error) return <Card title="Content"><ErrorBox error={content.error} /></Card>;
  // key: start over from the saved content whenever it is reloaded
  return <ContentForm key={content.dataUpdatedAt} editionId={editionId} original={content.data} />;
}

function ContentForm({ editionId, original }: { editionId: string; original: string }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState(original);
  // Diffing a large text is slow; do it on a deferred copy so typing stays smooth.
  const deferred = useDeferredValue(draft);
  const operation = useMemo(() => diffOperation(original, deferred), [original, deferred]);
  const length = useMemo(() => cpLength(deferred), [deferred]);
  const changed = draft !== original;

  const save = useMutation({
    mutationFn: async () => {
      // Diff the current draft (not the deferred copy) so nothing typed is lost.
      const op = diffOperation(original, draft);
      if (!op) return;
      await unwrap(
        library.PATCH("/v2/editions/{edition_id}/content", {
          params: { path: { edition_id: editionId } },
          body: op,
        }),
      );
    },
    onSuccess: () => {
      toast("Content saved");
      queryClient.invalidateQueries({ queryKey: ["editions", "content", editionId] });
    },
  });

  return (
    <Card
      title={`Content · ${length.toLocaleString()} characters`}
      actions={
        <>
          {changed && (
            <Button size="sm" variant="ghost" onClick={() => setDraft(original)} disabled={save.isPending}>
              Discard changes
            </Button>
          )}
          <Button size="sm" variant="primary" disabled={!changed || !operation || save.isPending} onClick={() => save.mutate()}>
            {save.isPending ? "Saving…" : "Save content"}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <p className="text-xs text-zinc-500">
          Saving sends one edit covering everything between your first and last change. The library moves the
          positions of segments and annotations to match, so they stay attached to the same text.
        </p>
        <Textarea
          className="min-h-[50vh] font-sans text-base leading-relaxed"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          spellCheck={false}
        />
        {changed && operation && (
          <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
            Unsaved: {describeOperation(operation)}
          </p>
        )}
        <ErrorBox error={save.error} />
      </div>
    </Card>
  );
}
