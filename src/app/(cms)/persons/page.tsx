"use client";

import { useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { unwrap } from "@/lib/api";
import { library } from "@/lib/library/client";
import type { components } from "@/lib/library/schema";
import { displayLocalized, type Localized } from "@/lib/localized";
import { ConfirmDelete } from "@/components/confirm-delete";
import { LocalizedEditor } from "@/components/localized-editor";
import { LocalizedListEditor } from "@/components/localized-list-editor";
import { Modal } from "@/components/modal";
import { Pager } from "@/components/pager";
import { useToast } from "@/components/toast";
import {
  Button,
  Card,
  Empty,
  ErrorBox,
  Field,
  FormActions,
  Id,
  Input,
  Loading,
  PageHeader,
  Table,
  Td,
} from "@/components/ui";

type Person = components["schemas"]["PersonOutput"];

const LIMIT = 50;

export default function PersonsPage() {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [bdrc, setBdrc] = useState("");
  const [offset, setOffset] = useState(0);
  const [editing, setEditing] = useState<Person | "new" | null>(null);

  // The library needs at least 2 characters to search by name.
  const nameQuery = name.trim().length >= 2 ? name.trim() : undefined;
  const query = { name: nameQuery, bdrc: bdrc.trim() || undefined, limit: LIMIT, offset };

  const persons = useQuery({
    queryKey: ["persons", query],
    queryFn: () => unwrap(library.GET("/v2/persons", { params: { query } })),
    placeholderData: keepPreviousData,
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["persons"] });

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
        {persons.isPending && <Loading />}
        <ErrorBox error={persons.error} />
        {persons.data?.items.length === 0 && <Empty>No persons found.</Empty>}
        {!!persons.data?.items.length && (
          <Table head={["Name", "Other names", "BDRC", "Wiki", "ID", ""]}>
            {persons.data.items.map((p) => (
              <tr key={p.id}>
                <Td className="font-medium">{displayLocalized(p.name)}</Td>
                <Td className="max-w-xs text-xs text-zinc-600">
                  {[
                    ...Object.values(p.name).filter((v) => v !== displayLocalized(p.name)),
                    ...(p.alt_names ?? []).map((n) => displayLocalized(n)),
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
                    onDelete={() =>
                      unwrap(library.DELETE("/v2/persons/{person_id}", { params: { path: { person_id: p.id } } }))
                    }
                    onDone={refresh}
                  >
                    <p>The library refuses if this person is credited on any text or audio.</p>
                  </ConfirmDelete>
                </Td>
              </tr>
            ))}
          </Table>
        )}
        {persons.data && (
          <Pager
            offset={offset}
            limit={LIMIT}
            count={persons.data.items.length}
            hasMore={persons.data.has_more}
            onChange={setOffset}
          />
        )}
      </Card>
      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing && editing !== "new" ? `Edit “${displayLocalized(editing.name)}”` : "New person"}
        wide
      >
        {editing && (
          <PersonForm person={editing === "new" ? null : editing} onClose={() => setEditing(null)} onSaved={refresh} />
        )}
      </Modal>
    </>
  );
}

function PersonForm({
  person,
  onClose,
  onSaved,
}: {
  person: Person | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [name, setName] = useState<Localized | null>(person?.name ?? null);
  const [altNames, setAltNames] = useState<Localized[]>(person?.alt_names ?? []);
  const [bdrc, setBdrc] = useState(person?.bdrc ?? "");
  const [wiki, setWiki] = useState(person?.wiki ?? "");

  const save = useMutation({
    mutationFn: () => {
      const ids = { ...(bdrc.trim() ? { bdrc: bdrc.trim() } : {}), ...(wiki.trim() ? { wiki: wiki.trim() } : {}) };
      if (person) {
        return unwrap(
          library.PATCH("/v2/persons/{person_id}", {
            params: { path: { person_id: person.id } },
            body: { name: name!, alt_names: altNames, ...ids },
          }),
        );
      }
      return unwrap(
        library.POST("/v2/persons", { body: { name: name!, alt_names: altNames.length ? altNames : null, ...ids } }),
      );
    },
    onSuccess: () => {
      toast(person ? "Person saved" : "Person created");
      onSaved();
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
        <Field label="BDRC ID" hint={person?.bdrc ? "The library can change this ID but not remove it." : "e.g. P64"}>
          <Input value={bdrc} onChange={(e) => setBdrc(e.target.value)} />
        </Field>
        <Field label="Wikidata ID" hint={person?.wiki ? "The library can change this ID but not remove it." : "e.g. Q123"}>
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
