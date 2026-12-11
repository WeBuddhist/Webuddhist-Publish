"use client";

import Link from "next/link";
import type { components } from "@/lib/library/schema";
import { formatBytes, formatDuration } from "@/lib/format";
import { displayLocalized } from "@/lib/localized";
import { Badge, Id, Table, Td } from "./ui";

type Recording = components["schemas"]["RecordingOutput"];

export function recordingLabel(r: Recording): string {
  return displayLocalized(r.title, `Recording ${r.id}`);
}

/** Recordings with a link to each one's page; `actions` adds buttons per row. */
export function RecordingsTable({
  recordings,
  actions,
  showEdition = true,
}: {
  recordings: Recording[];
  actions?: (r: Recording) => React.ReactNode;
  showEdition?: boolean;
}) {
  return (
    <Table head={["Recording", "Format", "Size", "Duration", ...(showEdition ? ["Follows edition"] : []), "ID", ""]}>
      {recordings.map((r) => (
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
            <Td>
              {r.edition_id ? (
                <Link href={`/editions/${r.edition_id}`} className="font-mono text-xs text-blue-700 hover:underline">
                  {r.edition_id}
                </Link>
              ) : (
                <span className="text-zinc-400">—</span>
              )}
            </Td>
          )}
          <Td>
            <Id value={r.id} />
          </Td>
          <Td className="text-right whitespace-nowrap">{actions?.(r)}</Td>
        </tr>
      ))}
    </Table>
  );
}
