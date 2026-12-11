"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { unwrap } from "@/lib/api";
import { library } from "@/lib/library/client";
import type { components } from "@/lib/library/schema";
import { displayLocalized, type Localized } from "@/lib/localized";
import { useCategories } from "@/lib/queries";
import { ConfirmDelete } from "@/components/confirm-delete";
import { LocalizedEditor } from "@/components/localized-editor";
import { Modal } from "@/components/modal";
import { useToast } from "@/components/toast";
import { Button, Card, Empty, ErrorBox, Field, FormActions, Id, Loading, PageHeader } from "@/components/ui";

type Category = components["schemas"]["CategoryOutput"];

type Editing = { mode: "create"; parent: Category | null } | { mode: "edit"; category: Category } | null;

export default function CategoriesPage() {
  const [editing, setEditing] = useState<Editing>(null);
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["categories"] });

  return (
    <>
      <PageHeader
        title="Categories"
        description="The category tree texts are filed under. Open a category to see its subcategories."
        actions={
          <Button variant="primary" onClick={() => setEditing({ mode: "create", parent: null })}>
            New top-level category
          </Button>
        }
      />
      <Card>
        <CategoryLevel parentId={null} depth={0} onEdit={setEditing} onChanged={refresh} />
      </Card>
      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={
          editing?.mode === "edit"
            ? `Edit “${displayLocalized(editing.category.title)}”`
            : editing?.parent
              ? `New subcategory of “${displayLocalized(editing.parent.title)}”`
              : "New top-level category"
        }
      >
        {editing && <CategoryForm editing={editing} onClose={() => setEditing(null)} onSaved={refresh} />}
      </Modal>
    </>
  );
}

function CategoryLevel({
  parentId,
  depth,
  onEdit,
  onChanged,
}: {
  parentId: string | null;
  depth: number;
  onEdit: (e: Editing) => void;
  onChanged: () => void;
}) {
  const categories = useCategories(parentId);
  if (categories.isPending) return <Loading />;
  if (categories.error) return <ErrorBox error={categories.error} />;
  if (!categories.data.length) return depth === 0 ? <Empty>No categories yet.</Empty> : null;

  return (
    <ul className={depth > 0 ? "ml-5 border-l border-zinc-200 pl-3" : ""}>
      {categories.data.map((c) => (
        <CategoryNode key={c.id} category={c} depth={depth} onEdit={onEdit} onChanged={onChanged} />
      ))}
    </ul>
  );
}

function CategoryNode({
  category,
  depth,
  onEdit,
  onChanged,
}: {
  category: Category;
  depth: number;
  onEdit: (e: Editing) => void;
  onChanged: () => void;
}) {
  const [open, setOpen] = useState(false);
  const hasChildren = (category.children?.length ?? 0) > 0;
  const others = Object.entries(category.title).filter(([, v]) => v !== displayLocalized(category.title));

  return (
    <li className="py-0.5">
      <div className="group flex items-center gap-2 rounded-md px-1 py-1 hover:bg-zinc-50">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          disabled={!hasChildren}
          aria-label={open ? "Collapse" : "Expand"}
          className="flex h-5 w-5 items-center justify-center rounded text-xs text-zinc-500 hover:bg-zinc-200 disabled:invisible"
        >
          {open ? "▾" : "▸"}
        </button>
        <span className="font-medium text-zinc-900">{displayLocalized(category.title)}</span>
        {others.length > 0 && <span className="truncate text-sm text-zinc-500">{others.map(([, v]) => v).join(" · ")}</span>}
        {hasChildren && <span className="text-xs text-zinc-400">{category.children!.length} sub</span>}
        <span className="ml-auto flex shrink-0 items-center gap-1 opacity-60 group-hover:opacity-100">
          <Id value={category.id} />
          <Button size="sm" variant="ghost" onClick={() => onEdit({ mode: "create", parent: category })}>
            + Sub
          </Button>
          <Button size="sm" variant="ghost" onClick={() => onEdit({ mode: "edit", category })}>
            Edit
          </Button>
          <ConfirmDelete
            what={`the category “${displayLocalized(category.title)}”`}
            onDelete={() =>
              unwrap(library.DELETE("/v2/categories/{category_id}", { params: { path: { category_id: category.id } } }))
            }
            onDone={onChanged}
          >
            <p>The library refuses if this category or any of its subcategories still has texts.</p>
          </ConfirmDelete>
        </span>
      </div>
      {open && <CategoryLevel parentId={category.id} depth={depth + 1} onEdit={onEdit} onChanged={onChanged} />}
    </li>
  );
}

function CategoryForm({
  editing,
  onClose,
  onSaved,
}: {
  editing: NonNullable<Editing>;
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const initial = editing.mode === "edit" ? editing.category : null;
  const [title, setTitle] = useState<Localized | null>(initial?.title ?? null);
  const [description, setDescription] = useState<Localized | null>(initial?.description ?? null);

  const save = useMutation({
    mutationFn: async () => {
      if (editing.mode === "edit") {
        return unwrap(
          library.PATCH("/v2/categories/{category_id}", {
            params: { path: { category_id: editing.category.id } },
            body: { title: title!, ...(description ? { description } : {}) },
          }),
        );
      }
      return unwrap(
        library.POST("/v2/categories", {
          body: { title: title!, description, parent_id: editing.parent?.id ?? null },
        }),
      );
    },
    onSuccess: () => {
      toast(editing.mode === "edit" ? "Category saved" : "Category created");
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
      <Field label="Title" required>
        <LocalizedEditor defaultValue={initial?.title} onChange={setTitle} />
      </Field>
      <Field
        label="Description"
        hint={editing.mode === "edit" ? "The library can change a description but not remove it." : undefined}
      >
        <LocalizedEditor defaultValue={initial?.description} onChange={setDescription} multiline />
      </Field>
      <ErrorBox error={save.error} />
      <FormActions
        onCancel={onClose}
        submitLabel={editing.mode === "edit" ? "Save" : "Create category"}
        pending={save.isPending}
        disabled={!title}
      />
    </form>
  );
}
