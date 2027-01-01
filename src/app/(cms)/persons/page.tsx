"use client";

import { useState } from "react";
import { keepPreviousData, useMutation } from "@tanstack/react-query";
import { api, library } from "@/lib/library/client";
import type { components } from "@/lib/library/schema";
import { displayLocalized, type Localized } from "@/lib/localized";
import { mergePatch } from "@/lib/merge-patch";
import { useDebounced } from "@/lib/use-debounced";
import { ConfirmDelete } from "@/components/confirm-delete";
import { LocalizedEditor } from "@/components/localized-editor";
import { LocalizedListEditor } from "@/components/localized-list-editor";
import { Modal } from "@/components/modal";
import { Pager } from "@/components/pager";
import { QueryTable } from "@/components/query-table";
import { useToast } from "@/components/toast";
import { Button, Card, ErrorBox, Field, FormActions, Id, Input, PageHeader, Td } from "@/components/ui";

type Person = components["schemas"]["PersonOutput"];

const LIMIT = 50;

export default function PersonsPage() {
  const [name, setName] = useState("");
  const [bdrc, setBdrc] = useState("");
  const [offset, setOffset] = useState(0);
  const [editing, setEditing] = useState<Person | "new" | null>(null);

  // The library needs at least 2 characters to search by name.
  const nameQuery = useDebounced(name.trim());
  const query = {
    name: nameQuery.length >= 2 ? nameQuery : undefined,
    bdrc: useDebounced(bdrc.trim()) || undefined,
    limit: LIMIT,
    offset,
  };

  const persons = api.useQuery("get", "/v2/persons", { params: { query } }, { placeholderData: keepPreviousData });

  return (
    <>
      <PageHeader
        title="Persons"
        description="Authors, translators and other contributors."
        actions={
          <Button variant="primary" onClick={() => setEditing("new")}>
            New person
          </Button>
        }
      />
      <Card
        title="Persons"
        actions={
          <>
            <Input
              placeholder="Search name (2+ letters)…"
              className="w-56"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setOffset(0);
              }}
            />
            <Input
              placeholder="BDRC ID"
              className="w-32"
              value={bdrc}
              onChange={(e) => {
                setBdrc(e.target.value);
                setOffset(0);
              }}
            />
          </>
        }
      >
        <QueryTable
          query={persons}
          items={persons.data?.items}
          head={["Name", "Other names", "BDRC", "Wiki", "ID", ""]}
          empty="No persons found."
        >
          {(p) => (
            <tr key={p.id}>
              <Td className="font-medium">{displayLocalized(p.name)}</Td>
              <Td className="max-w-xs text-xs text-zinc-600">
                {[
                  ...Object.values(p.name).filter((v) => v !== displayLocalized(p.name)),
                  ...p.alt_names.map((n) => displayLocalized(n)),
                ].join(" · ")}
              </Td>
              <Td className="font-mono text-xs">{p.bdrc}</Td>
              <Td className="font-mono text-xs">{p.wiki}</Td>
              <Td>
                <Id value={p.id} />
              </Td>
              <Td className="text-right whitespace-nowrap">
                <Button size="sm" variant="ghost" onClick={() => setEditing(p)}>
                  Edit
                </Button>
                <ConfirmDelete
                  what={`the person “${displayLocalized(p.name)}”`}
                  onDelete={() => library.DELETE("/v2/persons/{person_id}", { params: { path: { person_id: p.id } } })}
                >
                  <p>The library refuses if this person is credited on any text or audio.</p>
                </ConfirmDelete>
              </Td>
            </tr>
          )}
        </QueryTable>
        <Pager page={persons.data} offset={offset} limit={LIMIT} onChange={setOffset} />
      </Card>
      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing && editing !== "new" ? `Edit “${displayLocalized(editing.name)}”` : "New person"}
        wide
      >
        {editing && <PersonForm person={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
      </Modal>
    </>
  );
}

function PersonForm({ person, onClose }: { person: Person | null; onClose: () => void }) {
  const toast = useToast();
  const [name, setName] = useState<Localized | null>(person?.name ?? null);
  const [altNames, setAltNames] = useState<Localized[]>(person?.alt_names ?? []);
  const [bdrc, setBdrc] = useState(person?.bdrc ?? "");
  const [wiki, setWiki] = useState(person?.wiki ?? "");

  const save = useMutation({
    mutationFn: async () => {
      const details = { name: name!, alt_names: altNames, bdrc: bdrc.trim() || null, wiki: wiki.trim() || null };
      if (!person) return library.POST("/v2/persons", { body: details });
      const body = mergePatch(person, details);
      if (body) {
        await library.PATCH("/v2/persons/{person_id}", { params: { path: { person_id: person.id } }, body });
      }
    },
    onSuccess: () => {
      toast(person ? "Person saved" : "Person created");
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
      <Field label="Name" required>
        <LocalizedEditor defaultValue={person?.name} onChange={setName} />
      </Field>
      <Field label="Alternative names">
        <LocalizedListEditor defaultValue={person?.alt_names} onChange={setAltNames} addLabel="+ Add alternative name" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="BDRC ID" hint="e.g. P64">
          <Input value={bdrc} onChange={(e) => setBdrc(e.target.value)} />
        </Field>
        <Field label="Wikidata ID" hint="e.g. Q123">
          <Input value={wiki} onChange={(e) => setWiki(e.target.value)} />
        </Field>
      </div>
      <ErrorBox error={save.error} />
      <FormActions
        onCancel={onClose}
        submitLabel={person ? "Save" : "Create person"}
        pending={save.isPending}
        disabled={!name}
      />
    </form>
  );
}
