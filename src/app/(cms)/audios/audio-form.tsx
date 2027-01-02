"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { unwrap } from "@/lib/api";
import { AUDIO_ROLES, LICENSES } from "@/lib/enums";
import { library } from "@/lib/library/client";
import type { components } from "@/lib/library/schema";
import type { Localized } from "@/lib/localized";
import { mergePatch } from "@/lib/merge-patch";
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
}: {
  textId: string;
  audio: Audio | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const languages = useLanguages();
  const initialContributions = toContributionInputs(audio?.contributions ?? []);
  const [title, setTitle] = useState<Localized | null>(audio?.title ?? null);
  const [language, setLanguage] = useState(audio?.language ?? "");
  const [license, setLicense] = useState<S["LicenseType"]>(audio?.license ?? "unknown");
  const [date, setDate] = useState(audio?.date ?? "");
  const [contributions, setContributions] = useState<ContributionInput[]>(initialContributions);

  const save = useMutation({
    mutationFn: async () => {
      const details = {
        title,
        license,
        date: date.trim() || null,
        contributions: contributions as S["Performer"][], // the form only offers the roles of performers
        ...(language && { language }),
      };
      if (!audio) {
        const params = { path: { text_id: textId } };
        return (await unwrap(library.POST("/v2/texts/{text_id}/audios", { params, body: details }))).id;
      }
      const body = mergePatch({ ...audio, contributions: initialContributions }, details);
      if (body) {
        await library.PATCH("/v2/audios/{audio_id}", { params: { path: { audio_id: audio.id } }, body });
      }
      return audio.id;
    },
    onSuccess: (id) => {
      toast(audio ? "Audio saved" : "Audio created");
      onClose();
      if (!audio) router.push(`/audios/${id}`);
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
        <LocalizedEditor defaultValue={audio?.title} onChange={setTitle} />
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
            {Object.entries(LICENSES).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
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
          defaultValue={initialContributions}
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
