"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useParams } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { readAll, unwrap } from "@/lib/api";
import { formatBytes, formatDuration, formatMs } from "@/lib/format";
import { api, library } from "@/lib/library/client";
import type { components } from "@/lib/library/schema";
import { displayLocalized, type Localized } from "@/lib/localized";
import { mergePatch } from "@/lib/merge-patch";
import { useAudio, useEditionContent, useText } from "@/lib/queries";
import { cpLength, cpSlice } from "@/lib/text-ops";
import { ConfirmDelete } from "@/components/confirm-delete";
import { JsonField, parseJson } from "@/components/json-field";
import { LocalizedEditor } from "@/components/localized-editor";
import { Modal } from "@/components/modal";
import { QueryTable } from "@/components/query-table";
import { recordingLabel } from "@/components/recordings-table";
import { TextLink } from "@/components/refs";
import { useToast } from "@/components/toast";
import {
  Badge,
  Button,
  Card,
  DefinitionList,
  ErrorBox,
  Field,
  FormActions,
  Id,
  Input,
  Loading,
  PageHeader,
  Td,
} from "@/components/ui";

type S = components["schemas"];
type Recording = S["RecordingOutput"];
type Cue = S["RecordingCue"];

export default function RecordingPage() {
  const { id } = useParams<{ id: string }>();
  const recording = api.useQuery("get", "/v2/recordings/{recording_id}", { params: { path: { recording_id: id } } });
  const audio = useAudio(recording.data?.audio_id);
  const text = useText(recording.data?.text_id);
  const [editing, setEditing] = useState(false);
  const player = useRef<HTMLAudioElement>(null);
  const [nowMs, setNowMs] = useState(0);

  if (recording.isPending) return <Loading />;
  if (recording.error) return <ErrorBox error={recording.error} />;
  const r = recording.data;

  const playFrom = (ms: number) => {
    const el = player.current;
    if (!el) return;
    el.currentTime = ms / 1000;
    void el.play();
  };

  return (
    <>
      <PageHeader
        title={recordingLabel(r)}
        breadcrumbs={[
          { label: "Texts", href: "/texts" },
          { label: text.data ? displayLocalized(text.data.title) : "Text", href: `/texts/${r.text_id}` },
          { label: audio.data ? displayLocalized(audio.data.title, "Audio") : "Audio", href: `/audios/${r.audio_id}` },
          { label: "Recording" },
        ]}
        actions={
          <>
            <Button onClick={() => setEditing(true)}>Edit</Button>
            <ConfirmDelete
              size="md"
              what="this recording"
              onDelete={() =>
                library.DELETE("/v2/recordings/{recording_id}", { params: { path: { recording_id: id } } })
              }
              goTo={`/audios/${r.audio_id}`}
            >
              <p>Its cues are deleted too. The audio file itself stays in storage.</p>
            </ConfirmDelete>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Details">
          <DefinitionList
            items={[
              ["ID", <Id key="id" value={r.id} />],
              ["Text", <TextLink key="t" id={r.text_id} title={text.data?.title} />],
              [
                "Follows edition",
                <Link key="e" href={`/editions/${r.edition_id}`} className="font-mono text-blue-700 hover:underline">
                  {r.edition_id}
                </Link>,
              ],
              [
                "Audio",
                <Link key="a" href={`/audios/${r.audio_id}`} className="text-blue-700 hover:underline">
                  {audio.data ? displayLocalized(audio.data.title, r.audio_id) : r.audio_id}
                </Link>,
              ],
              ["Format", <Badge key="f">{r.format}</Badge>],
              ["Size", formatBytes(r.size_bytes)],
              ["Duration", r.duration_ms == null ? null : `${formatDuration(r.duration_ms)} (${r.duration_ms} ms)`],
            ]}
          />
        </Card>
        <Card title="Listen">
          <Player recordingId={id} playerRef={player} onTime={setNowMs} />
        </Card>
      </div>

      <CuesCard recording={r} nowMs={nowMs} onPlay={playFrom} />

      <Modal open={editing} onClose={() => setEditing(false)} title="Edit recording" wide>
        {editing && <RecordingForm recording={r} onClose={() => setEditing(false)} />}
      </Modal>
    </>
  );
}

function Player({
  recordingId,
  playerRef,
  onTime,
}: {
  recordingId: string;
  playerRef: React.RefObject<HTMLAudioElement | null>;
  onTime: (ms: number) => void;
}) {
  // A short-lived presigned link: the player can't send the API key itself. It is not read again after a change,
  // because a new link would stop the player.
  const url = api.useQuery(
    "get",
    "/v2/recordings/{recording_id}/content/url",
    { params: { path: { recording_id: recordingId } } },
    { staleTime: "static" },
  );
  if (url.isPending) return <Loading />;
  if (url.error) return <ErrorBox error={url.error} />;
  return (
    <audio
      ref={playerRef}
      controls
      preload="metadata"
      src={url.data.url}
      className="w-full"
      onTimeUpdate={(e) => onTime(Math.round(e.currentTarget.currentTime * 1000))}
    />
  );
}

function CuesCard({
  recording,
  nowMs,
  onPlay,
}: {
  recording: Recording;
  nowMs: number;
  onPlay: (ms: number) => void;
}) {
  const content = useEditionContent(recording.edition_id);
  const [editing, setEditing] = useState(false);
  const params = { path: { recording_id: recording.id } };
  const cues = api.useQuery("get", "/v2/recordings/{recording_id}/cues", { params });

  return (
    <Card
      className="mt-6"
      title={cues.data ? `Cues (${cues.data.length})` : "Cues"}
      actions={
        <>
          <Button size="sm" variant="primary" onClick={() => setEditing(true)}>
            Edit cues
          </Button>
          {!!cues.data?.length && (
            <ConfirmDelete
              label="Delete all"
              what={`all ${cues.data.length} cues of this recording`}
              onDelete={() => library.DELETE("/v2/recordings/{recording_id}/cues", { params })}
            />
          )}
        </>
      }
    >
      <p className="mb-3 text-xs text-zinc-500">
        Each cue says which stretch of the text is recited between two times. Click a time to play from there; the cue
        being played is highlighted.
      </p>
      <QueryTable query={cues} items={cues.data} head={["#", "Time", "Span", "Text"]} empty="No cues yet.">
        {(c, i) => {
          const active = nowMs >= c.start_ms && nowMs < c.end_ms;
          return (
            <tr key={`${c.start_ms}-${c.span.start}`} className={active ? "bg-amber-50" : undefined}>
              <Td className="text-zinc-500">{i + 1}</Td>
              <Td className="whitespace-nowrap">
                <button
                  type="button"
                  className="font-mono text-xs text-blue-700 hover:underline"
                  onClick={() => onPlay(c.start_ms)}
                >
                  ▶ {formatMs(c.start_ms)} – {formatMs(c.end_ms)}
                </button>
              </Td>
              <Td className="font-mono text-xs whitespace-nowrap text-zinc-500">
                {c.span.start}–{c.span.end}
              </Td>
              <Td className="max-w-xl">
                <span className="line-clamp-2">
                  {content.data === undefined ? "…" : cpSlice(content.data, c.span.start, c.span.end)}
                </span>
              </Td>
            </tr>
          );
        }}
      </QueryTable>
      <Modal open={editing} onClose={() => setEditing(false)} title="Edit cues" wide>
        {editing && (
          <CuesForm
            recording={recording}
            content={content.data}
            current={cues.data ?? []}
            onClose={() => setEditing(false)}
          />
        )}
      </Modal>
    </Card>
  );
}

/** Problems the library would reject, found before sending. */
function cueProblems(value: unknown, contentLength: number | undefined): string[] {
  if (!Array.isArray(value)) return ["The cues must be a JSON array."];
  const problems: string[] = [];
  let previousEnd = -1;
  value.forEach((c: Partial<Cue>, i) => {
    const n = `Cue ${i + 1}`;
    if (typeof c?.start_ms !== "number" || typeof c?.end_ms !== "number" || !c.span) {
      problems.push(`${n}: needs span, start_ms and end_ms.`);
      return;
    }
    if (c.start_ms >= c.end_ms) problems.push(`${n}: start_ms must be less than end_ms.`);
    if (c.start_ms < previousEnd) problems.push(`${n}: starts before the previous cue ends (cues must be in time order).`);
    if (c.span.start >= c.span.end) problems.push(`${n}: the span must cover at least one character.`);
    if (contentLength !== undefined && c.span.end > contentLength) {
      problems.push(`${n}: the span ends after the text (${contentLength} characters).`);
    }
    previousEnd = c.end_ms;
  });
  return problems.slice(0, 8);
}

/** One cue per segment, with the recording's duration shared out by segment length. A starting point to adjust. */
async function cuesFromSegments(editionId: string, durationMs: number): Promise<Cue[]> {
  const segments = await readAll(500, (query) =>
    unwrap(
      library.GET("/v2/editions/{edition_id}/segments", { params: { path: { edition_id: editionId }, query } }),
    ),
  );
  const spans = segments.map(({ lines }) => ({ start: lines[0].start, end: lines.at(-1)!.end }));
  const total = spans.reduce((sum, s) => sum + (s.end - s.start), 0) || 1;
  let at = 0;
  return spans.map((span, i) => {
    const start = Math.round(at);
    at += ((span.end - span.start) / total) * durationMs;
    const end = i === spans.length - 1 ? durationMs : Math.max(start + 1, Math.round(at));
    return { span, start_ms: start, end_ms: end };
  });
}

function CuesForm({
  recording,
  content,
  current,
  onClose,
}: {
  recording: Recording;
  content: string | undefined;
  current: Cue[];
  onClose: () => void;
}) {
  const toast = useToast();
  const [json, setJson] = useState(() => JSON.stringify(current, null, 2));
  const parsed = parseJson<Cue[]>(json);
  const problems = parsed.ok ? cueProblems(parsed.value, content === undefined ? undefined : cpLength(content)) : [];

  const generate = useMutation({
    mutationFn: () => cuesFromSegments(recording.edition_id, recording.duration_ms!),
    onSuccess: (cues) => {
      setJson(JSON.stringify(cues, null, 2));
      toast(`${cues.length} draft cues made from the segments`);
    },
    meta: { readOnly: true },
  });

  const save = api.useMutation("put", "/v2/recordings/{recording_id}/cues", {
    onSuccess: () => {
      toast("Cues saved");
      onClose();
    },
  });

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (parsed.ok) save.mutate({ params: { path: { recording_id: recording.id } }, body: parsed.value });
      }}
    >
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          disabled={!recording.duration_ms || generate.isPending}
          onClick={() => generate.mutate()}
        >
          {generate.isPending ? "Making drafts…" : "Draft one cue per segment"}
        </Button>
        <span className="text-xs text-zinc-500">
          {recording.duration_ms
            ? "Shares the duration out by segment length. Adjust the times afterwards."
            : "Set the recording's duration first to draft cues from segments."}
        </span>
      </div>
      <Field
        label="Cues (JSON)"
        hint='A list of {"span": {"start", "end"}, "start_ms", "end_ms"}, in time order and not overlapping. Spans are character positions in the edition text. Saving replaces all cues.'
      >
        <JsonField value={json} onChange={setJson} rows={18} />
      </Field>
      {problems.length > 0 && (
        <ul className="list-disc pl-5 text-sm text-red-700">
          {problems.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      )}
      <ErrorBox error={generate.error ?? save.error} />
      <FormActions
        onCancel={onClose}
        submitLabel="Save cues"
        pending={save.isPending}
        disabled={!parsed.ok || !parsed.value.length || problems.length > 0}
      />
    </form>
  );
}

function RecordingForm({ recording, onClose }: { recording: Recording; onClose: () => void }) {
  const toast = useToast();
  const [title, setTitle] = useState<Localized | null>(recording.title);
  const [duration, setDuration] = useState(recording.duration_ms?.toString() ?? "");

  const save = useMutation({
    mutationFn: async () => {
      const body = mergePatch(recording, { title, duration_ms: duration ? Number(duration) : null });
      if (body) {
        await library.PATCH("/v2/recordings/{recording_id}", { params: { path: { recording_id: recording.id } }, body });
      }
    },
    onSuccess: () => {
      toast("Recording saved");
      onClose();
    },
  });

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <Field label="Version name">
        <LocalizedEditor defaultValue={recording.title} onChange={setTitle} />
      </Field>
      <Field label="Duration (ms)">
        <Input type="number" min={0} value={duration} onChange={(e) => setDuration(e.target.value)} />
      </Field>
      <ErrorBox error={save.error} />
      <FormActions onCancel={onClose} submitLabel="Save" pending={save.isPending} />
    </form>
  );
}
