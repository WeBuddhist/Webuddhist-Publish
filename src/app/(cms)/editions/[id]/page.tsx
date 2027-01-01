"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { errorText, unwrap } from "@/lib/api";
import { library } from "@/lib/library/client";
import { useEdition, useEditionContent, useText } from "@/lib/queries";
import { applyOperation, contentOperations, cpLength } from "@/lib/text-ops";
import { ConfirmDelete } from "@/components/confirm-delete";
import { EditionLink, TextLink } from "@/components/refs";
import { useToast } from "@/components/toast";
import { Button, Card, DefinitionList, ErrorBox, Id, Loading, Textarea } from "@/components/ui";

export default function EditionOverviewPage() {
  const { id } = useParams<{ id: string }>();
  const edition = useEdition(id);
  const text = useText(edition.data?.text_id);
  if (!edition.data) return null; // the layout shows loading and errors
  const e = edition.data;

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-6 lg:grid-cols-[1fr_auto]">
        <Card title="Metadata">
          <DefinitionList
            items={[
              ["ID", <Id key="id" value={e.id} />],
              ["Text", <TextLink key="t" id={e.text_id} title={text.data?.title} />],
              ["Type", e.type],
              ["Source", e.source],
              [
                "Incipit title",
                e.incipit_title ? Object.entries(e.incipit_title).map(([l, v]) => `${v} (${l})`).join(" · ") : null,
              ],
              [
                "Alt. incipit titles",
                e.alt_incipit_titles.length
                  ? e.alt_incipit_titles.map((t) => Object.values(t).join(" · ")).join(" / ")
                  : null,
              ],
              ["Colophon", e.colophon ? <span className="whitespace-pre-line">{e.colophon}</span> : null],
              ["BDRC", e.bdrc],
              ["Wikidata", e.wiki],
              [
                "Excerpt of",
                e.excerpt_of && (
                  <EditionLink key="x" id={e.excerpt_of.edition_id}>
                    {e.excerpt_of.edition_id} ({e.excerpt_of.spans.length} spans)
                  </EditionLink>
                ),
              ],
              [
                "Transliteration of",
                e.transliteration_of && (
                  <span key="tr">
                    <EditionLink id={e.transliteration_of.edition_id} /> for readers of {e.phonetics_for}
                    {e.style && `, in the style of ${e.style}`}
                  </span>
                ),
              ],
            ]}
          />
        </Card>
        <Card title="Actions" className="lg:w-64">
          <div className="flex flex-col items-start gap-2">
            {!e.excerpt_of && <DownloadButton editionId={id} />}
            <ConfirmDelete
              size="md"
              label="Delete edition"
              what="this edition"
              onDelete={() => library.DELETE("/v2/editions/{edition_id}", { params: { path: { edition_id: id } } })}
              goTo={`/texts/${e.text_id}`}
            >
              <p>
                Its annotations and alignments are deleted with it. The library refuses while a recording, an excerpt
                or a transliteration uses it.
              </p>
            </ConfirmDelete>
          </div>
        </Card>
      </div>
      {e.excerpt_of ? (
        <Card title="Content">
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
  const open = useMutation({
    mutationFn: () =>
      unwrap(library.GET("/v2/editions/{edition_id}/content/url", { params: { path: { edition_id: editionId } } })),
    onSuccess: ({ url }) => window.open(url, "_blank", "noopener"),
    onError: (err) => toast(errorText(err), "error"),
    meta: { readOnly: true },
  });
  return (
    <Button disabled={open.isPending} onClick={() => open.mutate()}>
      Open content file
    </Button>
  );
}

function ContentViewer({ editionId }: { editionId: string }) {
  const content = useEditionContent(editionId);
  if (content.isPending) return <Loading />;
  if (content.error) return <ErrorBox error={content.error} />;
  return (
    <pre className="max-h-[60vh] overflow-auto rounded-md bg-zinc-50 p-3 text-sm whitespace-pre-wrap">
      {content.data}
    </pre>
  );
}

function ContentEditor({ editionId }: { editionId: string }) {
  const content = useEditionContent(editionId);
  if (content.isPending) return <Card title="Content"><Loading /></Card>;
  if (content.error) return <Card title="Content"><ErrorBox error={content.error} /></Card>;
  // key: start over when the library has another text
  return <ContentForm key={content.data} editionId={editionId} original={content.data} />;
}

function ContentForm({ editionId, original }: { editionId: string; original: string }) {
  const toast = useToast();
  const [saved, setSaved] = useState(original);
  const [draft, setDraft] = useState(original);
  // Counting a large text is slow; do it on a deferred copy so typing stays smooth.
  const deferred = useDeferredValue(draft);
  const length = useMemo(() => cpLength(deferred), [deferred]);
  const changed = draft !== saved;

  const save = useMutation({
    mutationFn: async () => {
      const params = { path: { edition_id: editionId } };
      // The positions of the changes are only right in the text that they were made in.
      const current = await unwrap(library.GET("/v2/editions/{edition_id}/content", { params }));
      if (current !== saved) {
        throw new Error("The text has changed since you opened it. Copy your version, then reload the page.");
      }
      let text = saved;
      for (const body of contentOperations(saved, draft)) {
        await library.PATCH("/v2/editions/{edition_id}/content", { params, body });
        text = applyOperation(text, body);
        setSaved(text); // if a later change fails, the next try only sends the rest
      }
    },
    onSuccess: () => toast("Content saved"),
  });

  return (
    <Card
      title={`Content · ${length.toLocaleString()} characters`}
      actions={
        <>
          {changed && (
            <Button size="sm" variant="ghost" onClick={() => setDraft(saved)} disabled={save.isPending}>
              Discard changes
            </Button>
          )}
          <Button size="sm" variant="primary" disabled={!changed || save.isPending} onClick={() => save.mutate()}>
            {save.isPending ? "Saving…" : "Save content"}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <p className="text-xs text-zinc-500">
          Segments and annotations move with the text, and stay attached to it. New text between two segments goes to
          the one before it.
        </p>
        <Textarea
          className="min-h-[50vh] font-sans text-base leading-relaxed"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          spellCheck={false}
        />
        <ErrorBox error={save.error} />
      </div>
    </Card>
  );
}
