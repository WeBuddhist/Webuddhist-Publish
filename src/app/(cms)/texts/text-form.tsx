"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { unwrap } from "@/lib/api";
import { LICENSES } from "@/lib/enums";
import { library } from "@/lib/library/client";
import type { components } from "@/lib/library/schema";
import type { Localized } from "@/lib/localized";
import { mergePatch } from "@/lib/merge-patch";
import { useLanguages } from "@/lib/queries";
import { CategoriesSelect } from "@/components/category-select";
import { ContributionsEditor, toContributionInputs, type ContributionInput } from "@/components/contributions-editor";
import { LocalizedEditor } from "@/components/localized-editor";
import { LocalizedListEditor } from "@/components/localized-list-editor";
import { TagChecklist, TextPicker } from "@/components/pickers";
import { useToast } from "@/components/toast";
import { Card, ErrorBox, Field, FormActions, Input, Select } from "@/components/ui";

type S = components["schemas"];
type Text = S["TextOutput"];

/** How the text depends on another one. A text can have only one of these. */
const RELATIONS = {
  translation_of: { option: "A translation of another text", label: "Translation of" },
  commentary_of: { option: "A commentary on another text", label: "Commentary on" },
  part_of: { option: "A part of a larger text, such as a chapter", label: "Part of" },
};
type Relation = keyof typeof RELATIONS;

/** Create a text (no `text`) or edit one. */
export function TextForm({ text }: { text?: Text }) {
  const router = useRouter();
  const toast = useToast();
  const languages = useLanguages();

  const initialContributions = toContributionInputs(text?.contributions ?? []);

  const [title, setTitle] = useState<Localized | null>(text?.title ?? null);
  const [altTitles, setAltTitles] = useState<Localized[]>(text?.alt_titles ?? []);
  const [language, setLanguage] = useState(text?.language ?? "");
  const [categoryIds, setCategoryIds] = useState<string[]>(text?.category_ids ?? []);
  const [license, setLicense] = useState<S["LicenseType"]>(text?.license ?? "unknown");
  const [date, setDate] = useState(text?.date ?? "");
  const [bdrc, setBdrc] = useState(text?.bdrc ?? "");
  const [wiki, setWiki] = useState(text?.wiki ?? "");
  const [contributions, setContributions] = useState<ContributionInput[]>(initialContributions);
  const [tagIds, setTagIds] = useState<string[]>(text?.tag_ids ?? []);
  // Relations can only be set when the text is created.
  const [relation, setRelation] = useState<Relation | "">("");
  const [relatedId, setRelatedId] = useState<string | null>(null);
  const isTranslation = relation === "translation_of";

  const save = useMutation({
    mutationFn: async (): Promise<string> => {
      const details = {
        title: title!,
        alt_titles: altTitles,
        language,
        license,
        date: date.trim() || null,
        bdrc: bdrc.trim() || null,
        wiki: wiki.trim() || null,
        contributions,
        tag_ids: tagIds,
      };
      if (!text) {
        const body = {
          ...details,
          category_ids: isTranslation ? [] : categoryIds,
          ...(relation && { [relation]: relatedId }),
        };
        return (await unwrap(library.POST("/v2/texts", { body }))).id;
      }
      const body = mergePatch(
        { ...text, contributions: initialContributions },
        { ...details, category_ids: categoryIds },
      );
      if (body) await library.PATCH("/v2/texts/{text_id}", { params: { path: { text_id: text.id } }, body });
      return text.id;
    },
    onSuccess: (id) => {
      toast(text ? "Text saved" : "Text created");
      router.push(`/texts/${id}`);
    },
  });

  // The last category of a text can't be removed. A text of another application has none here.
  const categoryMissing = !categoryIds.length && (text ? text.category_ids.length > 0 : !isTranslation);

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
              {Object.entries(LICENSES).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
          <div className="sm:col-span-2">
            {isTranslation ? (
              <Field label="Categories">
                <p className="text-sm text-zinc-500">A translation has the categories of the text it translates.</p>
              </Field>
            ) : (
              <Field
                label="Categories"
                required
                hint="One below each top-level category at most. The translations of a text share its categories."
              >
                <CategoriesSelect value={categoryIds} onChange={setCategoryIds} />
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
      </Card>

      {!text && (
        <Card title="Relations">
          <div className="flex flex-col gap-4">
            <Field label="This text is…" hint="Relations can only be set when the text is created.">
              <Select
                value={relation}
                onChange={(e) => {
                  setRelation(e.target.value as Relation | "");
                  setRelatedId(null);
                }}
              >
                <option value="">An original text</option>
                {Object.entries(RELATIONS).map(([value, { option }]) => (
                  <option key={value} value={value}>
                    {option}
                  </option>
                ))}
              </Select>
            </Field>
            {relation && (
              <Field label={RELATIONS[relation].label} required>
                <TextPicker value={relatedId} onChange={setRelatedId} />
              </Field>
            )}
          </div>
        </Card>
      )}

      <Card title="Contributors">
        <ContributionsEditor defaultValue={initialContributions} onChange={setContributions} />
      </Card>

      <Card title="Tags">
        <TagChecklist
          value={tagIds}
          onToggle={(id) => setTagIds(tagIds.includes(id) ? tagIds.filter((t) => t !== id) : [...tagIds, id])}
        />
      </Card>

      <ErrorBox error={save.error} />
      <FormActions
        onCancel={() => router.back()}
        submitLabel={text ? "Save text" : "Create text"}
        pending={save.isPending}
        disabled={!title || !language || categoryMissing || (!!relation && !relatedId)}
      />
    </form>
  );
}
