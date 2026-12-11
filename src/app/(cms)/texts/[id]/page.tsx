"use client";

import { useParams, useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { errorText, unwrap } from "@/lib/api";
import { LICENSES } from "@/lib/enums";
import { library } from "@/lib/library/client";
import { displayLocalized } from "@/lib/localized";
import { useText } from "@/lib/queries";
import { ConfirmDelete } from "@/components/confirm-delete";
import { ContributionsList } from "@/components/contributions-editor";
import { TagChecklist } from "@/components/pickers";
import { CategoryName, TextLink } from "@/components/refs";
import { useToast } from "@/components/toast";
import { ButtonLink, Card, DefinitionList, ErrorBox, Id, Loading, PageHeader } from "@/components/ui";

export default function TextPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const text = useText(id);

  if (text.isPending) return <Loading />;
  if (text.error) return <ErrorBox error={text.error} />;
  const t = text.data;
  const title = displayLocalized(t.title);

  return (
    <>
      <PageHeader
        title={title}
        breadcrumbs={[{ label: "Texts", href: "/texts" }, { label: title }]}
        actions={
          <>
            <ButtonLink href={`/texts/${id}/edit`}>Edit</ButtonLink>
            <ConfirmDelete
              size="md"
              what={`the text “${title}”`}
              onDelete={() => unwrap(library.DELETE("/v2/texts/{text_id}", { params: { path: { text_id: id } } }))}
              onDone={() => router.push("/texts")}
            >
              <p>The library refuses while the text has editions, or other texts point to it.</p>
            </ConfirmDelete>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Details">
          <DefinitionList
            items={[
              ["ID", <Id key="id" value={t.id} />],
              [
                "Title",
                <ul key="t">
                  {Object.entries(t.title).map(([lang, v]) => (
                    <li key={lang}>
                      <span className="mr-2 font-mono text-xs text-zinc-500">{lang}</span>
                      {v}
                    </li>
                  ))}
                </ul>,
              ],
              [
                "Alternative titles",
                t.alt_titles?.length ? (
                  <ul key="alt">
                    {t.alt_titles.map((a, i) => (
                      <li key={i}>{Object.values(a).join(" · ")}</li>
                    ))}
                  </ul>
                ) : null,
              ],
              ["Language", <span key="l" className="font-mono">{t.language}</span>],
              ["Category", <CategoryName key="c" id={t.category_id} />],
              ["License", LICENSES.find((l) => l.value === t.license)?.label ?? t.license],
              ["Date", t.date],
              ["BDRC", t.bdrc],
              ["Wikidata", t.wiki],
            ]}
          />
        </Card>

        <div className="flex flex-col gap-6">
          <Card title="Contributors">
            <ContributionsList items={t.contributions} />
          </Card>
          <Card title="Relations">
            <DefinitionList
              items={[
                ["Translation of", t.translation_of ? <TextLink id={t.translation_of} /> : null],
                ["Commentary on", t.commentary_of ? <TextLink id={t.commentary_of} /> : null],
                ["Part of", t.part_of ? <TextLink id={t.part_of} /> : null],
                ["Translations", t.translations?.length ? <TextLinks ids={t.translations} /> : null],
                ["Commentaries", t.commentaries?.length ? <TextLinks ids={t.commentaries} /> : null],
                ["Parts", t.parts?.length ? <TextLinks ids={t.parts} /> : null],
              ]}
            />
          </Card>
          <TagsCard textId={id} tagIds={t.tag_ids ?? []} />
        </div>
      </div>
    </>
  );
}

function TextLinks({ ids }: { ids: string[] | undefined }) {
  if (!ids?.length) return null;
  return (
    <ul className="flex flex-col gap-0.5">
      {ids.map((id) => (
        <li key={id}>
          <TextLink id={id} />
        </li>
      ))}
    </ul>
  );
}

/** Tags apply immediately: each toggle calls the add or remove endpoint. */
function TagsCard({ textId, tagIds }: { textId: string; tagIds: string[] }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const toggle = useMutation({
    mutationFn: async (next: string[]) => {
      const added = next.filter((id) => !tagIds.includes(id));
      const removed = tagIds.filter((id) => !next.includes(id));
      for (const tag_id of added) {
        await unwrap(library.POST("/v2/texts/{text_id}/tags/{tag_id}", { params: { path: { text_id: textId, tag_id } } }));
      }
      for (const tag_id of removed) {
        await unwrap(
          library.DELETE("/v2/texts/{text_id}/tags/{tag_id}", { params: { path: { text_id: textId, tag_id } } }),
        );
      }
    },
    onSuccess: () => toast("Tags updated"),
    onError: (err) => toast(errorText(err), "error"),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["texts"] }),
  });

  return (
    <Card title="Tags" actions={toggle.isPending ? <span className="text-xs text-zinc-500">Saving…</span> : null}>
      <TagChecklist value={tagIds} onChange={(next) => toggle.mutate(next)} />
    </Card>
  );
}
