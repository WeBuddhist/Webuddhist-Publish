"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { unwrap } from "@/lib/api";
import { AUDIO_ROLES, LICENSES } from "@/lib/enums";
import { library } from "@/lib/library/client";
import type { components } from "@/lib/library/schema";
import type { Localized } from "@/lib/localized";
import { useLanguages } from "@/lib/queries";
import { ContributionsEditor, toContributionInputs, type ContributionInput } from "@/components/contributions-editor";
import { LocalizedEditor } from "@/components/localized-editor";
import { useToast } from "@/components/toast";
import { ErrorBox, Field, FormActions, Input, Select } from "@/components/ui";

type S = components["schemas"];
type Audio = S["AudioOutput"];

/** Create an audio (one performance of a text), or edit an existing one. */
export function AudioForm({
  textId,
  audio,
  onClose,
  onSaved,
}: {
  textId: string;
  audio: Audio | null;
  onClose: () => void;
  onSaved: (id: string) => void;
}) {
  const toast = useToast();
  const languages = useLanguages();
  const [title, setTitle] = useState<Localized | null>(audio?.title ?? null);
  const [language, setLanguage] = useState(audio?.language ?? "");
  const [license, setLicense] = useState<S["LicenseType"]>(audio?.license ?? "public");
  const [date, setDate] = useState(audio?.date ?? "");
  const [contributions, setContributions] = useState<ContributionInput[]>(() =>
    toContributionInputs(audio?.contributions),
  );

  const save = useMutation({
    mutationFn: async () => {
      if (audio) {
        // Only send what changed: a PATCH can't clear a field, and contributions replace the whole list.
        const body: S["AudioPatch"] = {};
        if (title && JSON.stringify(title) !== JSON.stringify(audio.title ?? null)) body.title = title;
        if (language && language !== audio.language) body.language = language;
        if (license !== audio.license) body.license = license;
        if (date.trim() && date.trim() !== audio.date) body.date = date.trim();
        if (JSON.stringify(contributions) !== JSON.stringify(toContributionInputs(audio.contributions))) {
          body.contributions = contributions;
        }
        await unwrap(library.PATCH("/v2/audios/{audio_id}", { params: { path: { audio_id: audio.id } }, body }));
        return audio.id;
      }
      const created = await unwrap(
        library.POST("/v2/texts/{text_id}/audios", {
          params: { path: { text_id: textId } },
          body: {
            title,
            language: language || null,
            license,
            date: date.trim() || null,
            contributions,
          },
        }),
      );
      return created.id;
    },
    onSuccess: (id) => {
      toast(audio ? "Audio saved" : "Audio created");
      onSaved(id);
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
      <Field label="Title" hint="Optional, e.g. the name of the performance.">
        <LocalizedEditor defaultValue={audio?.title ?? undefined} onChange={setTitle} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Language" hint={audio ? undefined : "Leave empty to use the text's language."}>
          <Select value={language} onChange={(e) => setLanguage(e.target.value)}>
            <option value="">{audio ? "—" : "Same as the text"}</option>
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
        <Field label="Date" hint="Free text, e.g. 2024 or 1990s.">
          <Input value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
      </div>
      <Field label="Performers" required hint="At least one narrator, singer or musician.">
        <ContributionsEditor
          defaultValue={toContributionInputs(audio?.contributions)}
          onChange={setContributions}
          roles={AUDIO_ROLES}
        />
      </Field>
      <ErrorBox error={save.error} />
      <FormActions
        onCancel={onClose}
        submitLabel={audio ? "Save" : "Create audio"}
        pending={save.isPending}
        disabled={contributions.length === 0}
      />
    </form>
  );
}
