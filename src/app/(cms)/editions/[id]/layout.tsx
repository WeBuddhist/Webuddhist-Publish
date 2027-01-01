"use client";

import { useParams } from "next/navigation";
import type { components } from "@/lib/library/schema";
import { displayLocalized } from "@/lib/localized";
import { useEdition, useText } from "@/lib/queries";
import { editionLabel } from "@/components/edition-label";
import { LinkTabs } from "@/components/tabs";
import { Badge, ErrorBox, Loading, PageHeader } from "@/components/ui";
import { EDITION_TABS } from "./tabs";

export default function EditionLayout({ children }: { children: React.ReactNode }) {
  const { id } = useParams<{ id: string }>();
  const edition = useEdition(id);

  // The page is always there, in the same place, so it isn't mounted again when the header has loaded. That would send
  // its requests twice.
  return (
    <>
      {edition.isPending && <Loading />}
      <ErrorBox error={edition.error} />
      {edition.data && <EditionHeader edition={edition.data} />}
      {children}
    </>
  );
}

function EditionHeader({ edition }: { edition: components["schemas"]["EditionOutput"] }) {
  const text = useText(edition.text_id);
  const textTitle = text.data ? displayLocalized(text.data.title) : "…";
  return (
    <>
      <PageHeader
        title={
          <span className="flex items-center gap-3">
            {editionLabel(edition)}
            <Badge tone="blue">{edition.type}</Badge>
          </span>
        }
        description={`Edition of “${textTitle}”`}
        breadcrumbs={[
          { label: "Texts", href: "/texts" },
          { label: textTitle, href: `/texts/${edition.text_id}` },
          { label: "Edition" },
        ]}
      />
      <LinkTabs tabs={EDITION_TABS.map((t) => ({ href: `/editions/${edition.id}${t.path}`, label: t.label }))} />
    </>
  );
}
