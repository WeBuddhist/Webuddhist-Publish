"use client";

import Link from "next/link";
import type { components } from "@/lib/library/schema";
import { formatBytes, formatDuration } from "@/lib/format";
import { displayLocalized } from "@/lib/localized";
import { QueryTable } from "./query-table";
import { EditionLink } from "./refs";
import { Badge, Id, Td } from "./ui";

type Recording = components["schemas"]["RecordingOutput"];

export function recordingLabel(r: Recording): string {
  return displayLocalized(r.title, `Recording ${r.id}`);
}

/** Recordings with a link to each one's page; `actions` adds buttons per row. */
export function RecordingsTable({
  query,
  empty,
  actions,
  showEdition = true,
}: {
  query: { isPending: boolean; error: unknown; data?: Recording[] };
  /** Shown when there are no recordings. */
  empty: string;
  actions?: (r: Recording) => React.ReactNode;
  showEdition?: boolean;
}) {
  return (
    <QueryTable
      query={query}
      items={query.data}
      head={["Recording", "Format", "Size", "Duration", ...(showEdition ? ["Follows edition"] : []), "ID", ""]}
      empty={empty}
    >
      {(r) => (
        <tr key={r.id}>
          <Td>
            <Link href={`/recordings/${r.id}`} className="font-medium text-blue-700 hover:underline">
              {recordingLabel(r)}
            </Link>
          </Td>
          <Td>
            <Badge>{r.format}</Badge>
          </Td>
          <Td className="whitespace-nowrap">{formatBytes(r.size_bytes)}</Td>
          <Td className="font-mono text-xs">{formatDuration(r.duration_ms)}</Td>
          {showEdition && (
            <Td className="font-mono text-xs">
              <EditionLink id={r.edition_id} />
            </Td>
          )}
          <Td>
            <Id value={r.id} />
          </Td>
          <Td className="text-right whitespace-nowrap">{actions?.(r)}</Td>
        </tr>
      )}
    </QueryTable>
  );
}
