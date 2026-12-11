"use client";

import { useQuery } from "@tanstack/react-query";
import { errorText, unwrap } from "@/lib/api";
import { library } from "@/lib/library/client";

export function useSegmentContent(id: string) {
  return useQuery({
    queryKey: ["segment", id, "content"],
    queryFn: () => unwrap(library.GET("/v2/segments/{segment_id}/content", { params: { path: { segment_id: id } } })),
    staleTime: 60_000,
  });
}

/** A segment's text, fetched by ID and clamped to a few lines. */
export function SegmentText({ id, lines = 3 }: { id: string; lines?: number }) {
  const content = useSegmentContent(id);
  if (content.isPending) return <span className="text-zinc-400">…</span>;
  if (content.error) return <span className="text-red-700">{errorText(content.error)}</span>;
  return (
    <span className="whitespace-pre-wrap" style={{ display: "-webkit-box", WebkitLineClamp: lines, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
      {content.data}
    </span>
  );
}
