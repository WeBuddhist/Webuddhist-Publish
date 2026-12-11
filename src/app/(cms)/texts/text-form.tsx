"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { unwrap } from "@/lib/api";
import { LICENSES } from "@/lib/enums";
import { library } from "@/lib/library/client";
import type { components } from "@/lib/library/schema";
import type { Localized } from "@/lib/localized";
import { useLanguages } from "@/lib/queries";
import { CategorySelect } from "@/components/category-select";
import { ContributionsEditor, toContributionInputs, type ContributionInput } from "@/components/contributions-editor";
import { LocalizedEditor } from "@/components/localized-editor";
import { LocalizedListEditor } from "@/components/localized-list-editor";
import { TagChecklist, TextPicker } from "@/components/pickers";
import { useToast } from "@/components/toast";
import { Card, ErrorBox, Field, FormActions, Input, Select } from "@/components/ui";

type S = components["schemas"];
type Text = S["TextOutput"];
type TextPatch = S["TextPatch"];

type Relation = "none" | "translation_of" | "commentary_of";

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Create a text (no `text`) or edit one. */
export function TextForm({ text }: { text?: Text }) {
  const router = useRouter();
  const toast = useToast();
  const queryClient = useQueryClient();
  const languages = useLanguages();

  const initialContributions = toContributionInputs(text?.contributions);

  const [title, setTitle] = useState<Localized | null>(text?.title ?? null);
  const [altTitles, setAltTitles] = useState<Localized[]>(text?.alt_titles ?? []);
  const [language, setLanguage] = useState(text?.language ?? "");
  const [categoryId, setCategoryId] = useState<string | null>(text?.category_id ?? null);
  const [license, setLicense] = useState<S["LicenseType"]>(text?.license ?? "unknown");
  const [date, setDate] = useState(text?.date ?? "");
  const [bdrc, setBdrc] = useState(text?.bdrc ?? "");
  const [wiki, setWiki] = useState(text?.wiki ?? "");
  const [contributions, setContributions] = useState<ContributionInput[]>(initialContributions);
  const [tagIds, setTagIds] = useState<string[]>(text?.tag_ids ?? []);
  // Relations can only be set when the text is created.
  const [relation, setRelation] = useState<Relation>("none");
  const [relatedId, setRelatedId] = useState<string | null>(null);
  const [partOf, setPartOf] = useState<string | null>(null);
  const isTranslation = !text && relation === "translation_of";

  const save = useMutation({
    mutationFn: async (): Promise<string> => {
      const optional = (v: string) => (v.trim() ? v.trim() : undefined);

      if (!text) {
        const { id } = await unwrap(
          library.POST("/v2/texts", {
            body: {
              title: title!,
              alt_titles: altTitles.length ? altTitles : null,
              language,
              // Translations inherit their category; the library rejects one here.
              category_id: isTranslation ? undefined : (categoryId ?? undefined),
              license,
              date: optional(date) ?? null,
              bdrc: optional(bdrc) ?? null,
              wiki: optional(wiki) ?? null,
              contributions,
              tag_ids: tagIds,
              translation_of: relation === "translation_of" ? relatedId : null,
              commentary_of: relation === "commentary_of" ? relatedId : null,
              part_of: partOf,
            },
          }),
        );
        return id;
      }

      // Send only what changed: contributions and tags replace the whole list.
      const patch: TextPatch = {};
      if (!same(title, text.title)) patch.title = title!;
      if (!same(altTitles, text.alt_titles ?? [])) patch.alt_titles = altTitles;
      if (language !== text.language) patch.language = language;
      if (categoryId && categoryId !== text.category_id) {
        patch.category_id = categoryId;
        patch.expected_category_id = text.category_id; // guards against a concurrent move
      }
      if (license !== text.license) patch.license = license;
      if (optional(date) && date.trim() !== text.date) patch.date = date.trim();
      if (optional(bdrc) && bdrc.trim() !== text.bdrc) patch.bdrc = bdrc.trim();
      if (optional(wiki) && wiki.trim() !== text.wiki) patch.wiki = wiki.trim();
      if (!same(contributions, initialContributions)) patch.contributions = contributions;
      if (!same([...tagIds].sort(), [...(text.tag_ids ?? [])].sort())) patch.tag_ids = tagIds;

      if (Object.keys(patch).length > 0) {
        await unwrap(library.PATCH("/v2/texts/{text_id}", { params: { path: { text_id: text.id } }, body: patch }));
      }
      return text.id;
    },
    onSuccess: (id) => {
      toast(text ? "Text saved" : "Text created");
      queryClient.invalidateQueries({ queryKey: ["texts"] });
      router.push(`/texts/${id}`);
    },
  });

  const relationMissing = !text && relation !== "none" && !relatedId;
  const categoryMissing = !text && !isTranslation && !categoryId;

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <Card title="Title">
        <div className="flex flex-col gap-4">
          <Field label="Title" required>
            <LocalizedEditor defaultValue={text?.title} onChange={setTitle} />
          </Field>
          <Field label="Alternative titles">
            <LocalizedListEditor
              defaultValue={text?.alt_titles}
              onChange={setAltTitles}
              addLabel="+ Add alternative title"
            />
          </Field>
        </div>
      </Card>

      <Card title="Details">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Language" required hint="Language of the text itself">
            <Select value={language} onChange={(e) => setLanguage(e.target.value)} required>
              <option value="">Choose…</option>
              {language && !languages.data?.some((l) => l.code === language) && (
                <option value={language}>{language}</option>
              )}
              {languages.data?.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.name} ({l.code})
                </option>
              ))}
            </Select>
          </Field>
          <Field label="License">
            <Select value={license} onChange={(e) => setLicense(e.target.value as S["LicenseType"])}>
              {LICENSES.map((l) => (
                <option key={l.value} value={l.value}>
                  {l.label}
                </option>
              ))}
            </Select>
          </Field>
          <div className="sm:col-span-2">
            {isTranslation ? (
              <Field label="Category">
                <p className="text-sm text-zinc-500">A translation gets the category of the text it translates.</p>
              </Field>
            ) : (
              <Field label="Category" required={!text}>
                <CategorySelect value={categoryId} onChange={setCategoryId} />
              </Field>
            )}
          </div>
          <Field label="Date" hint="Free text, e.g. 11th century">
            <Input value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <div />
          <Field label="BDRC ID" hint="e.g. WA0RT0010">
            <Input value={bdrc} onChange={(e) => setBdrc(e.target.value)} />
          </Field>
          <Field label="Wikidata ID">
            <Input value={wiki} onChange={(e) => setWiki(e.target.value)} />
          </Field>
        </div>
        {text && (
          <p className="mt-3 text-xs text-zinc-500">
            The library can change date, BDRC and Wikidata IDs but not remove them.
          </p>
        )}
      </Card>

      {!text && (
        <Card title="Relations">
          <div className="flex flex-col gap-4">
            <Field label="This text is…" hint="Relations can only be set when the text is created.">
              <Select
                value={relation}
                onChange={(e) => {
                  setRelation(e.target.value as Relation);
                  setRelatedId(null);
                }}
              >
                <option value="none">An original text</option>
                <option value="translation_of">A translation of another text</option>
                <option value="commentary_of">A commentary on another text</option>
              </Select>
            </Field>
            {relation !== "none" && (
              <Field label={relation === "translation_of" ? "Translation of" : "Commentary on"} required>
                <TextPicker value={relatedId} onChange={setRelatedId} />
              </Field>
            )}
            <Field label="Part of" hint="The larger text this text belongs to (optional)">
              <TextPicker value={partOf} onChange={setPartOf} />
            </Field>
          </div>
        </Card>
      )}

      <Card title="Contributors">
        <ContributionsEditor defaultValue={initialContributions} onChange={setContributions} />
      </Card>

      <Card title="Tags">
        <TagChecklist value={tagIds} onChange={setTagIds} />
      </Card>

      <ErrorBox error={save.error} />
      <FormActions
        onCancel={() => router.back()}
        submitLabel={text ? "Save text" : "Create text"}
        pending={save.isPending}
        disabled={!title || !language || categoryMissing || relationMissing}
      />
    </form>
  );
}
