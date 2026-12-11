"use client";

import { useLanguages } from "@/lib/queries";
import { Card, ErrorBox, Loading, PageHeader } from "@/components/ui";

export default function Dashboard() {
  const languages = useLanguages();

  return (
    <>
      <PageHeader title="Dashboard" description="Manage the WeBuddhist library: texts, editions, annotations and audio." />
      <Card title="Library connection">
        {languages.isPending && <Loading label="Checking the library API…" />}
        <ErrorBox error={languages.error} />
        {languages.data && (
          <p className="text-sm text-zinc-700">
            Connected. The library has {languages.data.length} languages.
          </p>
        )}
      </Card>
    </>
  );
}
