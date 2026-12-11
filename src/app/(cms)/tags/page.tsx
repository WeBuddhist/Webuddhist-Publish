"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { unwrap } from "@/lib/api";
import { library } from "@/lib/library/client";
import { displayLocalized, type Localized } from "@/lib/localized";
import { useTags } from "@/lib/queries";
import { ConfirmDelete } from "@/components/confirm-delete";
import { LocalizedEditor } from "@/components/localized-editor";
import { Modal } from "@/components/modal";
import { useToast } from "@/components/toast";
import { Button, Card, Empty, ErrorBox, Field, FormActions, Id, Input, Loading, PageHeader, Table, Td } from "@/components/ui";

export default function TagsPage() {
  const tags = useTags();
  const queryClient = useQueryClient();
  const [creating, setCreating] = useState(false);
  const [filter, setFilter] = useState("");

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["tags"] });
  const needle = filter.trim().toLowerCase();
  const shown = tags.data?.filter(
    (t) => !needle || Object.values(t.title).some((v) => v.toLowerCase().includes(needle)) || t.id.includes(filter.trim()),
  );

  return (
    <>
      <PageHeader
        title="Tags"
        description="Labels for texts and segments. Tags can be created and deleted; the library has no tag editing."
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
        {tags.isPending && <Loading />}
        <ErrorBox error={tags.error} />
        {shown?.length === 0 && <Empty>No tags match.</Empty>}
        {!!shown?.length && (
          <Table head={["Title", "Other languages", "Description", "ID", ""]}>
            {shown.map((t) => (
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
                    onDelete={() => unwrap(library.DELETE("/v2/tags/{tag_id}", { params: { path: { tag_id: t.id } } }))}
                    onDone={refresh}
                  >
                    <p>The tag is also removed from every text and segment that has it.</p>
                  </ConfirmDelete>
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      <CreateTagModal open={creating} onClose={() => setCreating(false)} onCreated={refresh} />
    </>
  );
}

function CreateTagModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title="New tag">
      <CreateTagForm onClose={onClose} onCreated={onCreated} />
    </Modal>
  );
}

// Rendered only while the modal is open, so its state starts fresh each time.
function CreateTagForm({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const toast = useToast();
  const [title, setTitle] = useState<Localized | null>(null);
  const [description, setDescription] = useState<Localized | null>(null);

  const create = useMutation({
    mutationFn: () => unwrap(library.POST("/v2/tags", { body: { title: title!, description } })),
    onSuccess: () => {
      toast("Tag created");
      onCreated();
      onClose();
    },
  });

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        create.mutate();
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
