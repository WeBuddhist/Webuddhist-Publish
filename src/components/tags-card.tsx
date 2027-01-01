"use client";

import { useMutation } from "@tanstack/react-query";
import { errorText } from "@/lib/api";
import { TagChecklist } from "./pickers";
import { useToast } from "./toast";
import { Card } from "./ui";

/** The tags of a text or a segment. They apply immediately: each click adds or removes one tag. */
export function TagsCard({
  tagIds,
  onAdd,
  onRemove,
}: {
  tagIds: string[];
  onAdd: (tagId: string) => Promise<unknown>;
  onRemove: (tagId: string) => Promise<unknown>;
}) {
  const toast = useToast();
  const toggle = useMutation({
    mutationFn: (id: string) => (tagIds.includes(id) ? onRemove(id) : onAdd(id)),
    onSuccess: () => toast("Tags updated"),
    onError: (err) => toast(errorText(err), "error"),
  });
  return (
    <Card title="Tags" actions={toggle.isPending ? <span className="text-xs text-zinc-500">Saving…</span> : null}>
      <TagChecklist value={tagIds} onToggle={toggle.mutate} />
    </Card>
  );
}
