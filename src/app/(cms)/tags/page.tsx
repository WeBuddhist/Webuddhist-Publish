"use client";

import { useState } from "react";
import { api, library } from "@/lib/library/client";
import { displayLocalized, type Localized } from "@/lib/localized";
import { useTags } from "@/lib/queries";
import { ConfirmDelete } from "@/components/confirm-delete";
import { LocalizedEditor } from "@/components/localized-editor";
import { Modal } from "@/components/modal";
import { QueryTable } from "@/components/query-table";
import { useToast } from "@/components/toast";
import { Button, Card, ErrorBox, Field, FormActions, Id, Input, PageHeader, Td } from "@/components/ui";

export default function TagsPage() {
  const tags = useTags();
  const [creating, setCreating] = useState(false);
  const [filter, setFilter] = useState("");

  const needle = filter.trim().toLowerCase();
  const shown = tags.data?.filter(
    (t) => !needle || Object.values(t.title).some((v) => v.toLowerCase().includes(needle)) || t.id.includes(filter.trim()),
  );

  return (
    <>
      <PageHeader
        title="Tags"
        description="Labels for texts and segments."
        actions={
          <Button variant="primary" onClick={() => setCreating(true)}>
            New tag
          </Button>
        }
      />
      <Card
        title={tags.data ? `${tags.data.length} tags` : "Tags"}
        actions={<Input placeholder="Filter…" className="w-56" value={filter} onChange={(e) => setFilter(e.target.value)} />}
      >
        <QueryTable
          query={tags}
          items={shown}
          head={["Title", "Other languages", "Description", "ID", ""]}
          empty="No tags match."
        >
          {(t) => (
            <tr key={t.id}>
              <Td className="font-medium">{displayLocalized(t.title)}</Td>
              <Td className="text-xs text-zinc-600">{Object.keys(t.title).join(", ")}</Td>
              <Td className="max-w-sm text-xs whitespace-pre-line text-zinc-600">
                {displayLocalized(t.description, "")}
              </Td>
              <Td>
                <Id value={t.id} />
              </Td>
              <Td className="text-right">
                <ConfirmDelete
                  what={`the tag “${displayLocalized(t.title)}”`}
                  onDelete={() => library.DELETE("/v2/tags/{tag_id}", { params: { path: { tag_id: t.id } } })}
                >
                  <p>The tag is also removed from every text and segment that has it.</p>
                </ConfirmDelete>
              </Td>
            </tr>
          )}
        </QueryTable>
      </Card>
      <Modal open={creating} onClose={() => setCreating(false)} title="New tag">
        {creating && <CreateTagForm onClose={() => setCreating(false)} />}
      </Modal>
    </>
  );
}

function CreateTagForm({ onClose }: { onClose: () => void }) {
  const toast = useToast();
  const [title, setTitle] = useState<Localized | null>(null);
  const [description, setDescription] = useState<Localized | null>(null);

  const create = api.useMutation("post", "/v2/tags", {
    onSuccess: () => {
      toast("Tag created");
      onClose();
    },
  });

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        create.mutate({ body: { title: title!, description } });
      }}
    >
      <Field label="Title" required>
        <LocalizedEditor onChange={setTitle} />
      </Field>
      <Field label="Description">
        <LocalizedEditor onChange={setDescription} multiline />
      </Field>
      <ErrorBox error={create.error} />
      <FormActions onCancel={onClose} submitLabel="Create tag" pending={create.isPending} disabled={!title} />
    </form>
  );
}
