"use client";

import { useParams } from "next/navigation";
import { displayLocalized } from "@/lib/localized";
import { useEdition, useText } from "@/lib/queries";
import { editionLabel } from "@/components/edition-label";
import { LinkTabs } from "@/components/tabs";
import { Badge, ErrorBox, Loading, PageHeader } from "@/components/ui";
import { EDITION_TABS } from "./tabs";

export default function EditionLayout({ children }: { children: React.ReactNode }) {
  const { id } = useParams<{ id: string }>();
  const edition = useEdition(id);
  const text = useText(edition.data?.text_id);

  // Always render the page itself (it waits for the same cached query), so
  // navigation never drops the page segment while the header loads.
  if (!edition.data) {
    return (
      <>
        {edition.error ? <ErrorBox error={edition.error} /> : <Loading />}
        {children}
      </>
    );
  }

  const e = edition.data;
  const textTitle = text.data ? displayLocalized(text.data.title) : "…";

  return (
    <>
      <PageHeader
        title={
          <span className="flex items-center gap-3">
            {editionLabel(e)}
            <Badge tone="blue">{e.type}</Badge>
          </span>
        }
        description={`Edition of “${textTitle}”`}
        breadcrumbs={[
          { label: "Texts", href: "/texts" },
          { label: textTitle, href: `/texts/${e.text_id}` },
          { label: "Edition" },
        ]}
      />
      <LinkTabs tabs={EDITION_TABS.map((t) => ({ href: `/editions/${id}${t.path}`, label: t.label }))} />
      {children}
    </>
  );
}
