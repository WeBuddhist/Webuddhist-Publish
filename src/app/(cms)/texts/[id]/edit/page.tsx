"use client";

import { useParams } from "next/navigation";
import { displayLocalized } from "@/lib/localized";
import { useText } from "@/lib/queries";
import { ErrorBox, Loading, PageHeader } from "@/components/ui";
import { TextForm } from "../../text-form";

export default function EditTextPage() {
  const { id } = useParams<{ id: string }>();
  const text = useText(id);

  if (text.isPending) return <Loading />;
  if (text.error) return <ErrorBox error={text.error} />;

  const title = displayLocalized(text.data.title);
  return (
    <>
      <PageHeader
        title={`Edit “${title}”`}
        breadcrumbs={[{ label: "Texts", href: "/texts" }, { label: title, href: `/texts/${id}` }, { label: "Edit" }]}
      />
      {/* key: remount the form when the text is reloaded, so it starts from fresh data */}
      <TextForm key={text.dataUpdatedAt} text={text.data} />
    </>
  );
}
