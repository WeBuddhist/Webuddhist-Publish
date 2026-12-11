"use client";

import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { unwrap } from "@/lib/api";
import { library } from "@/lib/library/client";
import { RecordingsTable } from "@/components/recordings-table";
import { Card, Empty, ErrorBox, Loading } from "@/components/ui";

export default function EditionRecordingsPage() {
  const { id } = useParams<{ id: string }>();
  const recordings = useQuery({
    queryKey: ["recordings", "by-edition", id],
    queryFn: () =>
      unwrap(library.GET("/v2/editions/{edition_id}/recordings", { params: { path: { edition_id: id } } })),
  });

  return (
    <Card title={recordings.data ? `Recordings (${recordings.data.length})` : "Recordings"}>
      <p className="mb-3 text-xs text-zinc-500">
        Recordings that follow this edition: their cues point into its text. Upload recordings from the text&apos;s
        audios.
      </p>
      {recordings.isPending && <Loading />}
      <ErrorBox error={recordings.error} />
      {recordings.data?.length === 0 && <Empty>No recordings follow this edition.</Empty>}
      {!!recordings.data?.length && <RecordingsTable recordings={recordings.data} showEdition={false} />}
    </Card>
  );
}
