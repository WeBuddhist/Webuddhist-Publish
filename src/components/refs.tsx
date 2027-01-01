"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { displayLocalized, type Localized } from "@/lib/localized";
import { useCategory, useTags } from "@/lib/queries";
import { Badge } from "./ui";

// Small components that show other records.

/** Shows the ID until the title is there. To show several texts, read their titles with `useTexts`. */
export function TextLink({ id, title }: { id: string; title: Localized | undefined }) {
  return (
    <Link href={`/texts/${id}`} className="text-blue-700 hover:underline">
      {displayLocalized(title, id)}
    </Link>
  );
}

export function EditionLink({ id, children = id }: { id: string; children?: ReactNode }) {
  return (
    <Link href={`/editions/${id}`} className="text-blue-700 hover:underline">
      {children}
    </Link>
  );
}

export function CategoryNames({ ids }: { ids: string[] }) {
  if (!ids.length) return <span className="text-zinc-400">—</span>;
  return (
    <ul>
      {ids.map((id) => (
        <li key={id}>
          <CategoryName id={id} />
        </li>
      ))}
    </ul>
  );
}

function CategoryName({ id }: { id: string }) {
  const category = useCategory(id);
  return <>{category.data ? displayLocalized(category.data.title) : "…"}</>;
}

export function TagBadges({ ids }: { ids: string[] }) {
  const tags = useTags();
  if (!ids.length) return <span className="text-zinc-400">—</span>;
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
