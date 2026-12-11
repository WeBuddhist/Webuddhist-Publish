"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { unwrap } from "@/lib/api";
import { BIBLIOGRAPHY_TYPES } from "@/lib/enums";
import { library } from "@/lib/library/client";
import type { components } from "@/lib/library/schema";
import { displayLocalized } from "@/lib/localized";
import { useEditionContent } from "@/lib/queries";
import { singlePagePagination } from "@/lib/text-ops";
import { ConfirmDelete } from "@/components/confirm-delete";
import { JsonField, parseJson } from "@/components/json-field";
import { Modal } from "@/components/modal";
import { SpanFields, type SpanValue } from "@/components/span-fields";
import { useToast } from "@/components/toast";
import {
  Badge,
  Button,
  Card,
  Empty,
  ErrorBox,
  Field,
  FormActions,
  Input,
  Loading,
  Select,
  Table,
  Td,
  Textarea,
} from "@/components/ui";

type S = components["schemas"];

/** Shared per-page context: the edition and its content split into code points. */
type Ctx = { editionId: string; content: string | undefined; chars: string[] | null; refresh: () => void };

function excerpt(chars: string[] | null, start: number, end: number, max = 90) {
  if (!chars) return "…";
  const text = chars.slice(start, Math.min(end, start + max)).join("");
  return end - start > max ? `${text}…` : text;
}

const PAGE = 100;

/** Shows the first rows of a long list, with a button for more. */
function useShowMore<T>(items: T[] | undefined) {
  const [limit, setLimit] = useState(PAGE);
  const shown = items?.slice(0, limit) ?? [];
  const more =
    items && items.length > limit ? (
      <div className="pt-3 text-center">
        <Button size="sm" onClick={() => setLimit((l) => l + PAGE * 5)}>
          Show more ({items.length - limit} hidden)
        </Button>
      </div>
    ) : null;
  return { shown, more };
}

const metadataOf = (name: string) => (name.trim() ? { name: name.trim() } : null);

export default function AnnotationsPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const content = useEditionContent(id);
  const chars = useMemo(() => (content.data ? Array.from(content.data) : null), [content.data]);
  const ctx: Ctx = {
    editionId: id,
    content: content.data,
    chars,
    refresh: () => queryClient.invalidateQueries({ queryKey: ["annotations", id] }),
  };

  return (
    <div className="flex flex-col gap-6">
      <p className="text-sm text-zinc-600">
        Annotations point at character positions in the edition&apos;s content. Use “Pick from text” to select
        a passage instead of typing positions. Annotations can be added and deleted; the library has no editing.
      </p>
      <ErrorBox error={content.error} />
      <PaginationCard ctx={ctx} />
      <TocCard ctx={ctx} />
      <BibliographicCard ctx={ctx} />
      <DurchenCard ctx={ctx} />
      <FootnoteCard ctx={ctx} />
      <YigchungCard ctx={ctx} />
    </div>
  );
}

function useAnnotations<T>(editionId: string, kind: string, fetch: () => Promise<T>) {
  return useQuery({ queryKey: ["annotations", editionId, kind], queryFn: fetch });
}

/** Card with a list and an "Add" button that opens a form in a modal. */
function AnnotationCard({
  title,
  help,
  count,
  addLabel,
  form,
  extraActions,
  children,
}: {
  title: string;
  help: string;
  count?: number;
  addLabel?: string;
  form?: (close: () => void) => ReactNode;
  extraActions?: ReactNode;
  children: ReactNode;
}) {
  const [adding, setAdding] = useState(false);
  return (
    <Card
      title={count === undefined ? title : `${title} (${count})`}
      actions={
        <>
          {extraActions}
          {form && (
            <Button size="sm" onClick={() => setAdding(true)}>
              {addLabel ?? "+ Add"}
            </Button>
          )}
        </>
      }
    >
      <p className="mb-3 text-xs text-zinc-500">{help}</p>
      {children}
      {form && (
        <Modal open={adding} onClose={() => setAdding(false)} title={`${addLabel ?? "Add"} · ${title}`} wide>
          {form(() => setAdding(false))}
        </Modal>
      )}
    </Card>
  );
}

function QueryState({ query, empty, isEmpty }: { query: { isPending: boolean; error: unknown }; empty: string; isEmpty: boolean }) {
  if (query.isPending) return <Loading />;
  if (query.error) return <ErrorBox error={query.error} />;
  if (isEmpty) return <Empty>{empty}</Empty>;
  return null;
}

/** Form wrapper: runs `submit`, reports success, refreshes the lists and closes. */
function AnnotationForm({
  ctx,
  close,
  submit,
  disabled,
  submitLabel = "Add",
  children,
}: {
  ctx: Ctx;
  close: () => void;
  submit: () => Promise<unknown>;
  disabled?: boolean;
  submitLabel?: string;
  children: ReactNode;
}) {
  const toast = useToast();
  const mutation = useMutation({
    mutationFn: submit,
    onSuccess: () => {
      toast("Annotation added");
      ctx.refresh();
      close();
    },
  });
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        mutation.mutate();
      }}
    >
      {children}
      <ErrorBox error={mutation.error} />
      <FormActions onCancel={close} submitLabel={submitLabel} pending={mutation.isPending} disabled={disabled} />
    </form>
  );
}

const path = (editionId: string) => ({ params: { path: { edition_id: editionId } } });

/* ---------------------------------- Pagination --------------------------------- */

function PaginationCard({ ctx }: { ctx: Ctx }) {
  const pagination = useAnnotations(ctx.editionId, "pagination", () =>
    unwrap(library.GET("/v2/editions/{edition_id}/pagination", path(ctx.editionId))),
  );
  const p = pagination.data;
  const pages = p?.volumes.flatMap((v) => v.pages.map((page) => ({ volume: v.index, page }))) ?? [];

  return (
    <AnnotationCard
      title="Pagination"
      help="Maps the content to the volumes and pages of the physical source. An edition has at most one."
      addLabel="+ Add pagination"
      form={p ? undefined : (close) => <PaginationForm ctx={ctx} close={close} />}
      extraActions={
        p && (
          <ConfirmDelete
            what="this edition's pagination"
            onDelete={() => unwrap(library.DELETE("/v2/paginations/{pagination_id}", { params: { path: { pagination_id: p.id } } }))}
            onDone={ctx.refresh}
          />
        )
      }
    >
      <QueryState query={pagination} empty="No pagination." isEmpty={!p} />
      {p && (
        <>
          <p className="mb-2 text-sm text-zinc-700">
            {p.volumes.length} volume{p.volumes.length === 1 ? "" : "s"}, {pages.length} page
            {pages.length === 1 ? "" : "s"}
            {p.metadata?.name && ` · ${p.metadata.name}`}
          </p>
          <div className="max-h-80 overflow-y-auto">
            <Table head={["Volume", "Page", "Span", "Lines", "Starts with"]}>
              {pages.map(({ volume, page }, i) => {
                const start = page.lines[0].start;
                const end = page.lines.at(-1)!.end;
                return (
                  <tr key={`${volume}-${page.reference}-${i}`}>
                    <Td>{volume ?? "—"}</Td>
                    <Td className="font-mono text-xs">{page.reference}</Td>
                    <Td className="font-mono text-xs">
                      {start}–{end}
                    </Td>
                    <Td>{page.lines.length}</Td>
                    <Td className="max-w-md truncate">{excerpt(ctx.chars, start, end, 60)}</Td>
                  </tr>
                );
              })}
            </Table>
          </div>
        </>
      )}
    </AnnotationCard>
  );
}

function PaginationForm({ ctx, close }: { ctx: Ctx; close: () => void }) {
  const [mode, setMode] = useState<"single" | "json">("single");
  const [reference, setReference] = useState("1");
  const [json, setJson] = useState("");
  return (
    <AnnotationForm
      ctx={ctx}
      close={close}
      disabled={!ctx.content || (mode === "json" && !json.trim())}
      submit={() => {
        let body: S["PaginationInput"];
        if (mode === "single") body = singlePagePagination(ctx.content!, reference.trim() || "1");
        else {
          const parsed = parseJson<S["PaginationInput"]>(json);
          if (!parsed.ok) throw new Error(`JSON: ${parsed.error}`);
          body = parsed.value;
        }
        return unwrap(library.POST("/v2/editions/{edition_id}/pagination", { ...path(ctx.editionId), body }));
      }}
    >
      <Field label="Pages">
        <Select value={mode} onChange={(e) => setMode(e.target.value as "single" | "json")}>
          <option value="single">One page holding all lines</option>
          <option value="json">Custom (JSON)</option>
        </Select>
      </Field>
      {mode === "single" ? (
        <Field label="Page reference">
          <Input className="w-40" value={reference} onChange={(e) => setReference(e.target.value)} />
        </Field>
      ) : (
        <Field
          label="Pagination JSON"
          hint='{"volumes": [{"index": 1, "pages": [{"reference": "1a", "lines": [{"start": 0, "end": 80}, {"start": 80, "end": 160}]}]}]}'
        >
          <JsonField value={json} onChange={setJson} />
        </Field>
      )}
    </AnnotationForm>
  );
}

/* ------------------------------- Table of contents ------------------------------ */

const TOC_EXAMPLE = `{
  "sections": [
    {
      "title": { "en": "Chapter 1" },
      "span": { "start": 0, "end": 100 },
      "subsections": []
    }
  ]
}`;

function TocCard({ ctx }: { ctx: Ctx }) {
  const tocs = useAnnotations(ctx.editionId, "toc", () =>
    unwrap(library.GET("/v2/editions/{edition_id}/table-of-contents", path(ctx.editionId))),
  );
  return (
    <AnnotationCard
      title="Table of contents"
      help="Chapters and sections, each with a title and a span; sections can be nested."
      count={tocs.data?.length}
      addLabel="+ Add table of contents"
      form={(close) => <TocForm ctx={ctx} close={close} />}
    >
      <QueryState query={tocs} empty="No table of contents." isEmpty={!tocs.data?.length} />
      {tocs.data?.map((toc) => (
        <div key={toc.id} className="mb-3 rounded-md border border-zinc-200 p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-sm font-medium">{toc.metadata?.name ?? "Table of contents"}</span>
            <ConfirmDelete
              what="this table of contents"
              onDelete={() => unwrap(library.DELETE("/v2/table-of-contents/{toc_id}", { params: { path: { toc_id: toc.id } } }))}
              onDone={ctx.refresh}
            />
          </div>
          <TocSections sections={toc.sections} />
        </div>
      ))}
    </AnnotationCard>
  );
}

function TocSections({ sections }: { sections: S["TableOfContentsSectionOutput"][] }) {
  return (
    <ul className="ml-4 list-disc text-sm">
      {sections.map((s) => (
        <li key={s.id} className="py-0.5">
          {displayLocalized(s.title)}{" "}
          <span className="font-mono text-xs text-zinc-500">
            {s.span.start}–{s.span.end}
          </span>
          {!!s.subsections?.length && <TocSections sections={s.subsections} />}
        </li>
      ))}
    </ul>
  );
}

function TocForm({ ctx, close }: { ctx: Ctx; close: () => void }) {
  const [json, setJson] = useState(TOC_EXAMPLE);
  return (
    <AnnotationForm
      ctx={ctx}
      close={close}
      disabled={!json.trim()}
      submit={() => {
        const parsed = parseJson<S["TableOfContentsInput"]>(json);
        if (!parsed.ok) throw new Error(`JSON: ${parsed.error}`);
        return unwrap(library.POST("/v2/editions/{edition_id}/table-of-contents", { ...path(ctx.editionId), body: parsed.value }));
      }}
    >
      <Field label="Table of contents JSON" hint="Titles are language → text maps; spans are character positions.">
        <JsonField value={json} onChange={setJson} rows={16} />
      </Field>
    </AnnotationForm>
  );
}

/* --------------------------------- Bibliographic -------------------------------- */

function BibliographicCard({ ctx }: { ctx: Ctx }) {
  const items = useAnnotations(ctx.editionId, "bibliographic", () =>
    unwrap(library.GET("/v2/editions/{edition_id}/bibliographic", path(ctx.editionId))),
  );
  const list = useShowMore(items.data);
  return (
    <AnnotationCard
      title="Bibliographic metadata"
      help="Marks where the title, author, colophon, incipit and similar appear in the text."
      count={items.data?.length}
      form={(close) => <BibliographicForm ctx={ctx} close={close} />}
    >
      <QueryState query={items} empty="None." isEmpty={!items.data?.length} />
      {!!items.data?.length && (
        <Table head={["Type", "Span", "Text", "Name", ""]}>
          {list.shown.map((b) => (
            <tr key={b.id}>
              <Td>
                <Badge>{b.type}</Badge>
              </Td>
              <Td className="font-mono text-xs">
                {b.span.start}–{b.span.end}
              </Td>
              <Td className="max-w-md">{excerpt(ctx.chars, b.span.start, b.span.end)}</Td>
              <Td>{b.metadata?.name}</Td>
              <Td className="text-right">
                <ConfirmDelete
                  what={`this ${b.type} annotation`}
                  onDelete={() =>
                    unwrap(library.DELETE("/v2/bibliographic/{bibliographic_id}", { params: { path: { bibliographic_id: b.id } } }))
                  }
                  onDone={ctx.refresh}
                />
              </Td>
            </tr>
          ))}
        </Table>
      )}
      {list.more}
    </AnnotationCard>
  );
}

function BibliographicForm({ ctx, close }: { ctx: Ctx; close: () => void }) {
  const [type, setType] = useState<S["BibliographyType"]>("title");
  const [span, setSpan] = useState<SpanValue>({ start: 0, end: 0 });
  const [name, setName] = useState("");
  return (
    <AnnotationForm
      ctx={ctx}
      close={close}
      disabled={span.end <= span.start}
      submit={() =>
        unwrap(
          library.POST("/v2/editions/{edition_id}/bibliographic", {
            ...path(ctx.editionId),
            body: { type, span, metadata: metadataOf(name) },
          }),
        )
      }
    >
      <Field label="Type" required>
        <Select value={type} onChange={(e) => setType(e.target.value as S["BibliographyType"])}>
          {BIBLIOGRAPHY_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Span" required>
        <SpanFields value={span} onChange={setSpan} content={ctx.content} />
      </Field>
      <Field label="Name (optional)">
        <Input value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
    </AnnotationForm>
  );
}

/* ----------------------------------- Durchens ----------------------------------- */

function DurchenCard({ ctx }: { ctx: Ctx }) {
  const items = useAnnotations(ctx.editionId, "durchens", () =>
    unwrap(library.GET("/v2/editions/{edition_id}/durchens", path(ctx.editionId))),
  );
  const list = useShowMore(items.data);
  return (
    <AnnotationCard
      title="Durchen (variant notes)"
      help="Notes on variant readings between witnesses, attached to a span."
      count={items.data?.length}
      form={(close) => <NoteForm ctx={ctx} close={close} />}
    >
      <QueryState query={items} empty="No durchen notes." isEmpty={!items.data?.length} />
      {!!items.data?.length && (
        <Table head={["Span", "Text in edition", "Note", ""]}>
          {list.shown.map((n) => (
            <tr key={n.id}>
              <Td className="font-mono text-xs whitespace-nowrap">
                {n.span.start}–{n.span.end}
              </Td>
              <Td className="max-w-xs">{excerpt(ctx.chars, n.span.start, n.span.end, 50)}</Td>
              <Td className="max-w-md whitespace-pre-wrap">{n.text}</Td>
              <Td className="text-right">
                <ConfirmDelete
                  what="this durchen note"
                  onDelete={() => unwrap(library.DELETE("/v2/durchens/{durchen_id}", { params: { path: { durchen_id: n.id } } }))}
                  onDone={ctx.refresh}
                />
              </Td>
            </tr>
          ))}
        </Table>
      )}
      {list.more}
    </AnnotationCard>
  );
}

function NoteForm({ ctx, close }: { ctx: Ctx; close: () => void }) {
  const [span, setSpan] = useState<SpanValue>({ start: 0, end: 0 });
  const [text, setText] = useState("");
  return (
    <AnnotationForm
      ctx={ctx}
      close={close}
      disabled={span.end <= span.start || !text.trim()}
      submit={() =>
        unwrap(
          library.POST("/v2/editions/{edition_id}/durchens", {
            ...path(ctx.editionId),
            body: [{ span, text: text.trim() }],
          }),
        )
      }
    >
      <Field label="Span" required>
        <SpanFields value={span} onChange={setSpan} content={ctx.content} />
      </Field>
      <Field label="Note" required>
        <Textarea value={text} onChange={(e) => setText(e.target.value)} />
      </Field>
    </AnnotationForm>
  );
}

/* ---------------------------------- Footnotes ---------------------------------- */

function FootnoteCard({ ctx }: { ctx: Ctx }) {
  const items = useAnnotations(ctx.editionId, "footnotes", () =>
    unwrap(library.GET("/v2/editions/{edition_id}/footnotes", path(ctx.editionId))),
  );
  const list = useShowMore(items.data);
  return (
    <AnnotationCard
      title="Footnotes"
      help="A note with a marker at one position in the text (between two characters)."
      count={items.data?.length}
      form={(close) => <FootnoteForm ctx={ctx} close={close} />}
      extraActions={
        !!items.data?.length && (
          <ConfirmDelete
            label="Delete all"
            what={`all ${items.data.length} footnotes of this edition`}
            onDelete={() => unwrap(library.DELETE("/v2/editions/{edition_id}/footnotes", path(ctx.editionId)))}
            onDone={ctx.refresh}
          />
        )
      }
    >
      <QueryState query={items} empty="No footnotes." isEmpty={!items.data?.length} />
      {!!items.data?.length && (
        <Table head={["Position", "Text before marker", "Footnote", ""]}>
          {list.shown.map((f) => (
            <tr key={f.id}>
              <Td className="font-mono text-xs">{f.position}</Td>
              <Td className="max-w-xs text-zinc-600">…{excerpt(ctx.chars, Math.max(0, f.position - 30), f.position)}</Td>
              <Td className="max-w-md whitespace-pre-wrap">{f.text}</Td>
              <Td className="text-right">
                <ConfirmDelete
                  what="this footnote"
                  onDelete={() => unwrap(library.DELETE("/v2/footnotes/{footnote_id}", { params: { path: { footnote_id: f.id } } }))}
                  onDone={ctx.refresh}
                />
              </Td>
            </tr>
          ))}
        </Table>
      )}
      {list.more}
    </AnnotationCard>
  );
}

function FootnoteForm({ ctx, close }: { ctx: Ctx; close: () => void }) {
  const [position, setPosition] = useState<SpanValue>({ start: 0, end: 0 });
  const [text, setText] = useState("");
  return (
    <AnnotationForm
      ctx={ctx}
      close={close}
      disabled={!text.trim()}
      submit={() =>
        unwrap(
          library.POST("/v2/editions/{edition_id}/footnotes", {
            ...path(ctx.editionId),
            body: [{ position: position.start, text: text.trim() }],
          }),
        )
      }
    >
      <Field label="Marker position" required hint="0 is before the first character">
        <SpanFields value={position} onChange={setPosition} content={ctx.content} single />
      </Field>
      <Field label="Footnote text" required>
        <Textarea value={text} onChange={(e) => setText(e.target.value)} />
      </Field>
    </AnnotationForm>
  );
}

/* ---------------------------------- Yigchungs ---------------------------------- */

function YigchungCard({ ctx }: { ctx: Ctx }) {
  const items = useAnnotations(ctx.editionId, "yigchungs", () =>
    unwrap(library.GET("/v2/editions/{edition_id}/yigchungs", path(ctx.editionId))),
  );
  const list = useShowMore(items.data);
  return (
    <AnnotationCard
      title="Yigchung (small script)"
      help="Marks passages printed in small script, such as interlinear commentary."
      count={items.data?.length}
      form={(close) => <YigchungForm ctx={ctx} close={close} />}
    >
      <QueryState query={items} empty="No yigchung marks." isEmpty={!items.data?.length} />
      {!!items.data?.length && (
        <Table head={["Span", "Text", "Name", ""]}>
          {list.shown.map((m) => (
            <tr key={m.id}>
              <Td className="font-mono text-xs whitespace-nowrap">
                {m.span.start}–{m.span.end}
              </Td>
              <Td className="max-w-lg">{excerpt(ctx.chars, m.span.start, m.span.end)}</Td>
              <Td>{m.metadata?.name}</Td>
              <Td className="text-right">
                <ConfirmDelete
                  what="this yigchung mark"
                  onDelete={() => unwrap(library.DELETE("/v2/yigchungs/{yigchung_id}", { params: { path: { yigchung_id: m.id } } }))}
                  onDone={ctx.refresh}
                />
              </Td>
            </tr>
          ))}
        </Table>
      )}
      {list.more}
    </AnnotationCard>
  );
}

function YigchungForm({ ctx, close }: { ctx: Ctx; close: () => void }) {
  const [span, setSpan] = useState<SpanValue>({ start: 0, end: 0 });
  const [name, setName] = useState("");
  return (
    <AnnotationForm
      ctx={ctx}
      close={close}
      disabled={span.end <= span.start}
      submit={() =>
        unwrap(
          library.POST("/v2/editions/{edition_id}/yigchungs", {
            ...path(ctx.editionId),
            body: [{ span, metadata: metadataOf(name) }],
          }),
        )
      }
    >
      <Field label="Span" required>
        <SpanFields value={span} onChange={setSpan} content={ctx.content} />
      </Field>
      <Field label="Name (optional)">
        <Input value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
    </AnnotationForm>
  );
}
