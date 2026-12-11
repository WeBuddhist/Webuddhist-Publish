"use client";

import { PageHeader } from "@/components/ui";
import { TextForm } from "../text-form";

export default function NewTextPage() {
  return (
    <>
      <PageHeader title="New text" breadcrumbs={[{ label: "Texts", href: "/texts" }, { label: "New" }]} />
      <TextForm />
    </>
  );
}
