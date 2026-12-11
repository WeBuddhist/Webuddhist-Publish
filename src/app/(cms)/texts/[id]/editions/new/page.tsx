"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { unwrap } from "@/lib/api";
import { EDITION_TYPES } from "@/lib/enums";
import { library } from "@/lib/library/client";
import type { components } from "@/lib/library/schema";
import { displayLocalized, type Localized } from "@/lib/localized";
import { useText } from "@/lib/queries";
import { cpLength, generateSegments, singlePagePagination } from "@/lib/text-ops";
import { JsonField, parseJson } from "@/components/json-field";
import { LocalizedEditor } from "@/components/localized-editor";
import { LocalizedListEditor } from "@/components/localized-list-editor";
import { useToast } from "@/components/toast";
import { Card, ErrorBox, Field, FormActions, Input, PageHeader, Select, Textarea } from "@/components/ui";

type S = components["schemas"];
type EditionType = S["EditionType"];
type SegmentChoice = "none" | "line" | "paragraph" | "json";
type PaginationChoice = "none" | "single" | "json";

const EXCERPT_EXAMPLE = `{
  "edition_id": "",
  "spans": [{ "start": 0, "end": 100 }]
}`;

export default function NewEditionPage() {
  const { id: textId } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const queryClient = useQueryClient();
  const text = useText(textId);

  const [type, setType] = useState<EditionType>("critical");
  const [source, setSource] = useState("");
  const [colophon, setColophon] = useState("");
  const [bdrc, setBdrc] = useState("");
  const [wiki, setWiki] = useState("");
  const [incipit, setIncipit] = useState<Localized | null>(null);
  const [altIncipits, setAltIncipits] = useState<Localized[]>([]);
  const [content, setContent] = useState("");
  const [segChoice, setSegChoice] = useState<SegmentChoice>("paragraph");
  const [segJson, setSegJson] = useState("");
  const [pageChoice, setPageChoice] = useState<PaginationChoice>("none");
  const [pageRef, setPageRef] = useState("1");
  const [pageJson, setPageJson] = useState("");
  const [excerptJson, setExcerptJson] = useState(EXCERPT_EXAMPLE);

  const isExcerpt = type === "excerpt";
  // The library's rules: critical needs segmentation and no pagination; diplomatic needs pagination.
  const segmentationRequired = type === "critical";
  const paginationRequired = type === "diplomatic";
  const paginationAllowed = type !== "critical" && !isExcerpt;

  // Preview on a deferred copy so typing in a long text stays smooth; the
  // request itself is built from the current content.
  const deferredContent = useDeferredValue(content);
  const generated = useMemo(
    () => (segChoice === "line" || segChoice === "paragraph" ? generateSegments(deferredContent, segChoice) : null),
    [deferredContent, segChoice],
  );

  const problems: string[] = [];
  if (!isExcerpt && !content.trim()) problems.push("Content is required.");
  if (segmentationRequired && segChoice === "none") problems.push("Critical editions need a segmentation.");
  if (paginationRequired && pageChoice === "none") problems.push("Diplomatic editions need a pagination.");
  if (type === "diplomatic" && !bdrc.trim()) problems.push("Diplomatic editions need a BDRC ID.");

  const create = useMutation({
    mutationFn: async () => {
      const metadata: S["EditionInput"] = {
        type,
        source: source.trim() || null,
        colophon: colophon.trim() || null,
        bdrc: bdrc.trim() || null,
        wiki: wiki.trim() || null,
        incipit_title: incipit,
        alt_incipit_titles: altIncipits.length ? altIncipits : null,
      };
      const body: S["EditionRequestModel"] = { metadata };

      if (isExcerpt) {
        const parsed = parseJson<S["ExcerptSource"]>(excerptJson);
        if (!parsed.ok) throw new Error(`Excerpt JSON: ${parsed.error}`);
        body.excerpt_of = parsed.value;
      } else {
        body.content = content;
        if (segChoice === "json") {
          const parsed = parseJson<S["SegmentationInput"]>(segJson);
          if (!parsed.ok) throw new Error(`Segmentation JSON: ${parsed.error}`);
          body.segmentation = parsed.value;
        } else if (segChoice === "line" || segChoice === "paragraph") {
          body.segmentation = { segments: generateSegments(content, segChoice) };
        }
        if (paginationAllowed && pageChoice === "single") {
          body.pagination = singlePagePagination(content, pageRef.trim() || "1");
        } else if (paginationAllowed && pageChoice === "json") {
          const parsed = parseJson<S["PaginationInput"]>(pageJson);
          if (!parsed.ok) throw new Error(`Pagination JSON: ${parsed.error}`);
          body.pagination = parsed.value;
        }
      }
      return unwrap(library.POST("/v2/texts/{text_id}/editions", { params: { path: { text_id: textId } }, body }));
    },
    onSuccess: ({ id }) => {
      toast("Edition created");
      queryClient.invalidateQueries({ queryKey: ["editions"] });
      queryClient.invalidateQueries({ queryKey: ["texts"] });
      router.push(`/editions/${id}`);
    },
  });

  const title = text.data ? displayLocalized(text.data.title) : "…";

  return (
    <>
      <PageHeader
        title="New edition"
        description={`For “${title}”`}
        breadcrumbs={[{ label: "Texts", href: "/texts" }, { label: title, href: `/texts/${textId}` }, { label: "New edition" }]}
      />
      <form
        className="flex flex-col gap-6"
        onSubmit={(e) => {
          e.preventDefault();
          create.mutate();
        }}
      >
        <Card title="Edition">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Type" required hint={EDITION_TYPES.find((t) => t.value === type)?.help}>
              <Select value={type} onChange={(e) => setType(e.target.value as EditionType)}>
                {EDITION_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Source" hint="Where this edition comes from, e.g. Degé">
              <Input value={source} onChange={(e) => setSource(e.target.value)} />
            </Field>
            <Field label="BDRC ID" required={type === "diplomatic"}>
              <Input value={bdrc} onChange={(e) => setBdrc(e.target.value)} />
            </Field>
            <Field label="Wikidata ID">
              <Input value={wiki} onChange={(e) => setWiki(e.target.value)} />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Incipit title">
                <LocalizedEditor onChange={setIncipit} />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="Alternative incipit titles">
                <LocalizedListEditor onChange={setAltIncipits} addLabel="+ Add alternative incipit title" />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="Colophon">
                <Textarea value={colophon} onChange={(e) => setColophon(e.target.value)} className="min-h-16" />
              </Field>
            </div>
          </div>
        </Card>

        {isExcerpt ? (
          <Card title="Excerpt source">
            <Field
              label="Source edition and spans"
              required
              hint="The edition this excerpt is taken from, and the character ranges (in order) that make up its content."
            >
              <JsonField value={excerptJson} onChange={setExcerptJson} rows={8} />
            </Field>
          </Card>
        ) : (
          <>
            <Card title={`Content · ${cpLength(deferredContent).toLocaleString()} characters`}>
              <Textarea
                className="min-h-[40vh] text-base leading-relaxed"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Paste the full text of the edition…"
                spellCheck={false}
              />
            </Card>

            <Card title="Segmentation">
              <div className="flex flex-col gap-3">
                <Field
                  label="Segments"
                  required={segmentationRequired}
                  hint="Segments are the units texts are aligned and searched by. They must cover the content with no gaps."
                >
                  <Select value={segChoice} onChange={(e) => setSegChoice(e.target.value as SegmentChoice)}>
                    {!segmentationRequired && <option value="none">No segmentation (add later)</option>}
                    <option value="paragraph">One segment per paragraph (blank-line separated)</option>
                    <option value="line">One segment per line</option>
                    <option value="json">Custom (JSON)</option>
                  </Select>
                </Field>
                {generated && (
                  <p className="text-sm text-zinc-600">{generated.length.toLocaleString()} segments will be created.</p>
                )}
                {segChoice === "json" && (
                  <JsonField
                    value={segJson}
                    onChange={setSegJson}
                    rows={10}
                  />
                )}
              </div>
            </Card>

            {paginationAllowed && (
              <Card title="Pagination">
                <div className="flex flex-col gap-3">
                  <Field
                    label="Pages"
                    required={paginationRequired}
                    hint="Pagination maps the content to volumes and pages of the physical source."
                  >
                    <Select value={pageChoice} onChange={(e) => setPageChoice(e.target.value as PaginationChoice)}>
                      {!paginationRequired && <option value="none">No pagination</option>}
                      <option value="single">One page holding all lines</option>
                      <option value="json">Custom (JSON)</option>
                    </Select>
                  </Field>
                  {pageChoice === "single" && (
                    <Field label="Page reference">
                      <Input className="w-40" value={pageRef} onChange={(e) => setPageRef(e.target.value)} />
                    </Field>
                  )}
                  {pageChoice === "json" && <JsonField value={pageJson} onChange={setPageJson} rows={10} />}
                </div>
              </Card>
            )}
          </>
        )}

        {problems.length > 0 && (
          <ul className="list-disc pl-5 text-sm text-amber-800">
            {problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        )}
        <ErrorBox error={create.error} />
        <FormActions
          onCancel={() => router.back()}
          submitLabel="Create edition"
          pending={create.isPending}
          disabled={problems.length > 0}
        />
      </form>
    </>
  );
}
