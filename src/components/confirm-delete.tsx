"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { errorText } from "@/lib/api";
import { Modal } from "./modal";
import { useToast } from "./toast";
import { Button, ErrorBox } from "./ui";

/** Delete button that asks for confirmation, runs `onDelete`, reports the result and opens the page `goTo`, if any. */
export function ConfirmDelete({
  what,
  onDelete,
  goTo,
  label = "Delete",
  size = "sm",
  children,
}: {
  /** Shown in the question, e.g. "the tag “Prayer”". */
  what: string;
  onDelete: () => Promise<unknown>;
  /** Needed when the record that gets deleted is the one that the page shows. */
  goTo?: string;
  label?: string;
  size?: "sm" | "md";
  /** Extra warning, e.g. what else gets deleted. */
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const toast = useToast();
  const mutation = useMutation({
    mutationFn: onDelete,
    onSuccess: () => {
      setOpen(false);
      toast("Deleted");
      if (goTo) router.push(goTo);
    },
    onError: (err) => toast(errorText(err), "error"),
    meta: { leavesPage: !!goTo },
  });

  return (
    <>
      <Button variant="dangerGhost" size={size} onClick={() => setOpen(true)}>
        {label}
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Confirm delete">
        <div className="flex flex-col gap-4 text-sm text-zinc-700">
          <p>Delete {what}? This can&apos;t be undone.</p>
          {children}
          <ErrorBox error={mutation.error} />
          <div className="flex justify-end gap-2">
            <Button onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="danger" disabled={mutation.isPending} onClick={() => mutation.mutate()}>
              {mutation.isPending ? "Deleting…" : "Delete"}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
