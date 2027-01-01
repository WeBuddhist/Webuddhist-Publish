"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { Modal } from "@/components/modal";
import { AudioForm } from "../../audios/audio-form";
import { LICENSES } from "@/lib/enums";
import { api, library } from "@/lib/library/client";
import type { components } from "@/lib/library/schema";
import { displayLocalized } from "@/lib/localized";
import { useText, useTextEditions, useTexts } from "@/lib/queries";
import { ConfirmDelete } from "@/components/confirm-delete";
import { ContributionsList } from "@/components/contributions-editor";
import { QueryTable } from "@/components/query-table";
import { CategoryNames, TextLink } from "@/components/refs";
import { TagsCard } from "@/components/tags-card";
import { editionLabel } from "@/components/edition-label";
import { Button, ButtonLink, Card, DefinitionList, ErrorBox, Id, Loading, PageHeader, Td } from "@/components/ui";
import Link from "next/link";

export default function TextPage() {
  const { id } = useParams<{ id: string }>();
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
              onDelete={() => library.DELETE("/v2/texts/{text_id}", { params: { path: { text_id: id } } })}
              goTo="/texts"
            >
              <p>The library refuses while the text has editions or audios, or other texts point to it.</p>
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
                t.alt_titles.length ? (
                  <ul key="alt">
                    {t.alt_titles.map((a, i) => (
                      <li key={i}>{Object.values(a).join(" · ")}</li>
                    ))}
                  </ul>
                ) : null,
              ],
              ["Language", <span key="l" className="font-mono">{t.language}</span>],
              ["Categories", <CategoryNames key="c" ids={t.category_ids} />],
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
          <RelationsCard text={t} />
          <TagsCard
            tagIds={t.tag_ids}
            onAdd={(tag_id) =>
              library.PUT("/v2/texts/{text_id}/tags/{tag_id}", { params: { path: { text_id: id, tag_id } } })
            }
            onRemove={(tag_id) =>
              library.DELETE("/v2/texts/{text_id}/tags/{tag_id}", { params: { path: { text_id: id, tag_id } } })
            }
          />
        </div>
      </div>
      <div className="mt-6 flex flex-col gap-6">
        <EditionsCard textId={id} />
        <AudiosCard textId={id} />
      </div>
    </>
  );
}

function RelationsCard({ text }: { text: components["schemas"]["TextOutput"] }) {
  const relations: [string, string[]][] = [
    ["Translation of", text.translation_of ? [text.translation_of] : []],
    ["Commentary on", text.commentary_of ? [text.commentary_of] : []],
    ["Part of", text.part_of ? [text.part_of] : []],
    ["Translations", text.translations],
    ["Commentaries", text.commentaries],
    ["Parts", text.parts],
  ];
  const texts = useTexts(relations.flatMap(([, ids]) => ids));
  return (
    <Card title="Relations">
      <DefinitionList
        items={relations.map(([label, ids]) => [
          label,
          ids.length ? (
            <ul key={label} className="flex flex-col gap-0.5">
              {ids.map((id) => (
                <li key={id}>
                  <TextLink id={id} title={texts.data?.get(id)?.title} />
                </li>
              ))}
            </ul>
          ) : null,
        ])}
      />
    </Card>
  );
}

function AudiosCard({ textId }: { textId: string }) {
  const [creating, setCreating] = useState(false);
  const audios = api.useQuery("get", "/v2/texts/{text_id}/audios", { params: { path: { text_id: textId } } });
  return (
    <Card
      title={audios.data ? `Audios (${audios.data.length})` : "Audios"}
      actions={<Button onClick={() => setCreating(true)}>New audio</Button>}
    >
      <QueryTable
        query={audios}
        items={audios.data}
        head={["Audio", "Language", "Performers", "Date", "Recordings", "ID"]}
        empty="No audios yet. An audio is one performance (reading or chant) of this text."
      >
        {(a) => (
          <tr key={a.id}>
            <Td>
              <Link href={`/audios/${a.id}`} className="font-medium text-blue-700 hover:underline">
                {displayLocalized(a.title, "Untitled audio")}
              </Link>
            </Td>
            <Td className="font-mono text-xs">{a.language}</Td>
            <Td>
              <ContributionsList items={a.contributions} />
            </Td>
            <Td>{a.date}</Td>
            <Td>{a.recordings.length}</Td>
            <Td>
              <Id value={a.id} />
            </Td>
          </tr>
        )}
      </QueryTable>
      <Modal open={creating} onClose={() => setCreating(false)} title="New audio" wide>
        {creating && <AudioForm textId={textId} audio={null} onClose={() => setCreating(false)} />}
      </Modal>
    </Card>
  );
}

function EditionsCard({ textId }: { textId: string }) {
  const editions = useTextEditions(textId);
  return (
    <Card
      title={editions.data ? `Editions (${editions.data.length})` : "Editions"}
      actions={<ButtonLink href={`/texts/${textId}/editions/new`}>New edition</ButtonLink>}
    >
      <QueryTable
        query={editions}
        items={editions.data}
        head={["Edition", "Type", "Source", "BDRC", "ID"]}
        empty="No editions yet."
      >
        {(e) => (
          <tr key={e.id}>
            <Td>
              <Link href={`/editions/${e.id}`} className="font-medium text-blue-700 hover:underline">
                {editionLabel(e)}
              </Link>
            </Td>
            <Td>{e.type}</Td>
            <Td>{e.source}</Td>
            <Td className="font-mono text-xs">{e.bdrc}</Td>
            <Td>
              <Id value={e.id} />
            </Td>
          </tr>
        )}
      </QueryTable>
    </Card>
  );
}
