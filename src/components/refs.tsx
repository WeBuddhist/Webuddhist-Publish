"use client";

import Link from "next/link";
import { displayLocalized } from "@/lib/localized";
import { useCategory, useTags, useText } from "@/lib/queries";
import { Badge } from "./ui";

// Small components that show a record by name given only its ID.

export function TextLink({ id }: { id: string | null | undefined }) {
  const text = useText(id);
  if (!id) return <span className="text-zinc-400">—</span>;
  return (
    <Link href={`/texts/${id}`} className="text-blue-700 hover:underline">
      {text.data ? displayLocalized(text.data.title) : text.isError ? id : "…"}
    </Link>
  );
}

export function CategoryName({ id }: { id: string | null | undefined }) {
  const category = useCategory(id);
  if (!id) return <span className="text-zinc-400">—</span>;
  return <>{category.data ? displayLocalized(category.data.title) : "…"}</>;
}

export function TagBadges({ ids }: { ids: string[] | null | undefined }) {
  const tags = useTags();
  if (!ids?.length) return <span className="text-zinc-400">—</span>;
  const byId = new Map(tags.data?.map((t) => [t.id, t]));
  return (
    <span className="flex flex-wrap gap-1">
      {ids.map((id) => (
        <Badge key={id} tone="blue">
          {byId.has(id) ? displayLocalized(byId.get(id)!.title) : id}
        </Badge>
      ))}
    </span>
  );
}
