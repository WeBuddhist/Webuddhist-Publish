"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { unwrap } from "@/lib/api";
import { formatBytes, formatDuration, formatMs } from "@/lib/format";
import { library } from "@/lib/library/client";
import type { components } from "@/lib/library/schema";
import { displayLocalized, type Localized } from "@/lib/localized";
import { useAudio, useEditionContent, useRecording, useText, useTextEditions } from "@/lib/queries";
import { cpLength, cpSlice } from "@/lib/text-ops";
import { ConfirmDelete } from "@/components/confirm-delete";
import { editionLabel } from "@/components/edition-label";
import { JsonField, parseJson } from "@/components/json-field";
import { LocalizedEditor } from "@/components/localized-editor";
import { Modal } from "@/components/modal";
import { recordingLabel } from "@/components/recordings-table";
import { TextLink } from "@/components/refs";
import { useToast } from "@/components/toast";
import {
  Badge,
  Button,
  Card,
  DefinitionList,
  Empty,
  ErrorBox,
  Field,
  FormActions,
  Id,
  Input,
  Loading,
  PageHeader,
  Select,
  Table,
  Td,
} from "@/components/ui";

type S = components["schemas"];
type Recording = S["RecordingOutput"];
type Cue = S["RecordingCue"];

const MAX_PAGE = 500;

export default function RecordingPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const recording = useRecording(id);
  const audio = useAudio(recording.data?.audio_id);
  const text = useText(recording.data?.text_id);
  const [editing, setEditing] = useState(false);
  const player = useRef<HTMLAudioElement>(null);
  const [nowMs, setNowMs] = useState(0);

  if (recording.isPending) return <Loading />;
  if (recording.error) return <ErrorBox error={recording.error} />;
  const r = recording.data;
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ["recordings"] });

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
                unwrap(library.DELETE("/v2/recordings/{recording_id}", { params: { path: { recording_id: id } } }))
              }
              onDone={() => {
                void queryClient.invalidateQueries({ queryKey: ["audios"] });
                router.push(`/audios/${r.audio_id}`);
              }}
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
              ["Text", <TextLink key="t" id={r.text_id} />],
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
        <div className="flex flex-col gap-6">
          <Card title="Listen">
            <Player recordingId={id} playerRef={player} onTime={setNowMs} />
          </Card>
          <FollowEditionCard recording={r} onChanged={refresh} />
        </div>
      </div>

      {r.edition_id && (
        <CuesCard recording={r} editionId={r.edition_id} nowMs={nowMs} onPlay={playFrom} />
      )}

      <Modal open={editing} onClose={() => setEditing(false)} title="Edit recording" wide>
        {editing && <RecordingForm recording={r} onClose={() => setEditing(false)} onSaved={refresh} />}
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
  // A short-lived presigned link: the player can't send the API key itself.
  const url = useQuery({
    queryKey: ["recordings", recordingId, "audio-url"],
    queryFn: () =>
      unwrap(
        library.GET("/v2/recordings/{recording_id}/audio-url", { params: { path: { recording_id: recordingId } } }),
      ),
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
  });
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

function FollowEditionCard({ recording, onChanged }: { recording: Recording; onChanged: () => void }) {
  const toast = useToast();
  const editions = useTextEditions(recording.text_id);
  const [choice, setChoice] = useState(recording.edition_id ?? "");

  const follow = useMutation({
    mutationFn: () =>
      unwrap(
        library.PUT("/v2/recordings/{recording_id}/edition/{edition_id}", {
          params: { path: { recording_id: recording.id, edition_id: choice } },
        }),
      ),
    onSuccess: () => {
      toast("Recording now follows this edition");
      onChanged();
    },
  });
  const unfollow = useMutation({
    mutationFn: () =>
      unwrap(
        library.DELETE("/v2/recordings/{recording_id}/edition", { params: { path: { recording_id: recording.id } } }),
      ),
    onSuccess: () => {
      toast("Recording no longer follows an edition");
      setChoice("");
      onChanged();
    },
  });

  const changing = !!recording.edition_id && choice !== recording.edition_id;

  return (
    <Card title="Follows edition">
      <p className="mb-3 text-xs text-zinc-500">
        Cues point into this edition&apos;s text, for follow-along playback. Switching editions or stopping deletes the
        existing cues.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Select
          aria-label="Edition"
          className="w-auto min-w-72 flex-1"
          value={choice}
          onChange={(e) => setChoice(e.target.value)}
        >
          <option value="">— none —</option>
          {editions.data?.map((e) => (
            <option key={e.id} value={e.id}>
              {editionLabel(e)} ({e.id})
            </option>
          ))}
        </Select>
        <Button
          variant={changing ? "danger" : "primary"}
          disabled={!choice || choice === recording.edition_id || follow.isPending}
          onClick={() => follow.mutate()}
        >
          {changing ? "Switch (deletes cues)" : "Follow"}
        </Button>
        {recording.edition_id && (
          <Button variant="dangerGhost" disabled={unfollow.isPending} onClick={() => unfollow.mutate()}>
            Stop following
          </Button>
        )}
      </div>
      {recording.edition_id && (
        <p className="mt-2 text-sm">
          Now:{" "}
          <Link href={`/editions/${recording.edition_id}`} className="font-mono text-xs text-blue-700 hover:underline">
            {recording.edition_id}
          </Link>
        </p>
      )}
      <ErrorBox error={follow.error ?? unfollow.error} />
    </Card>
  );
}

function CuesCard({
  recording,
  editionId,
  nowMs,
  onPlay,
}: {
  recording: Recording;
  editionId: string;
  nowMs: number;
  onPlay: (ms: number) => void;
}) {
  const queryClient = useQueryClient();
  const content = useEditionContent(editionId);
  const [editing, setEditing] = useState(false);
  const cues = useQuery({
    queryKey: ["recordings", recording.id, "cues"],
    queryFn: () =>
      unwrap(library.GET("/v2/recordings/{recording_id}/cues", { params: { path: { recording_id: recording.id } } })),
  });
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ["recordings", recording.id, "cues"] });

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
              onDelete={() =>
                unwrap(
                  library.DELETE("/v2/recordings/{recording_id}/cues", {
                    params: { path: { recording_id: recording.id } },
                  }),
                )
              }
              onDone={refresh}
            />
          )}
        </>
      }
    >
      <p className="mb-3 text-xs text-zinc-500">
        Each cue says which stretch of the text is recited between two times. Click a time to play from there; the cue
        being played is highlighted.
      </p>
      {cues.isPending && <Loading />}
      <ErrorBox error={cues.error ?? content.error} />
      {cues.data?.length === 0 && <Empty>No cues yet.</Empty>}
      {!!cues.data?.length && (
        <Table head={["#", "Time", "Span", "Text"]}>
          {cues.data.map((c, i) => {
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
                  {content.data === undefined ? "…" : <span className="line-clamp-2">{cpSlice(content.data, c.span.start, c.span.end)}</span>}
                </Td>
              </tr>
            );
          })}
        </Table>
      )}
      <Modal open={editing} onClose={() => setEditing(false)} title="Edit cues" wide>
        {editing && (
          <CuesForm
            recording={recording}
            editionId={editionId}
            content={content.data}
            current={cues.data ?? []}
            onClose={() => setEditing(false)}
            onSaved={refresh}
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
  const spans: S["Span"][] = [];
  for (let offset = 0; ; offset += MAX_PAGE) {
    const page = await unwrap(
      library.GET("/v2/editions/{edition_id}/segmentation/segments", {
        params: { path: { edition_id: editionId }, query: { limit: MAX_PAGE, offset } },
      }),
    );
    for (const s of page.items) {
      if (s.lines.length) spans.push({ start: s.lines[0].start, end: s.lines.at(-1)!.end });
    }
    if (!page.has_more) break;
  }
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
  editionId,
  content,
  current,
  onClose,
  onSaved,
}: {
  recording: Recording;
  editionId: string;
  content: string | undefined;
  current: Cue[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [json, setJson] = useState(() => JSON.stringify(current, null, 2));
  const parsed = parseJson<Cue[]>(json);
  const problems = parsed.ok ? cueProblems(parsed.value, content === undefined ? undefined : cpLength(content)) : [];

  const generate = useMutation({
    mutationFn: () => cuesFromSegments(editionId, recording.duration_ms!),
    onSuccess: (cues) => {
      setJson(JSON.stringify(cues, null, 2));
      toast(`${cues.length} draft cues made from the segments`);
    },
  });

  const save = useMutation({
    mutationFn: () =>
      unwrap(
        library.PUT("/v2/recordings/{recording_id}/cues", {
          params: { path: { recording_id: recording.id } },
          body: parsed.ok ? parsed.value : [],
        }),
      ),
    onSuccess: () => {
      toast("Cues saved");
      onSaved();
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
        disabled={!parsed.ok || problems.length > 0}
      />
    </form>
  );
}

function RecordingForm({
  recording,
  onClose,
  onSaved,
}: {
  recording: Recording;
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [title, setTitle] = useState<Localized | null>(recording.title ?? null);
  const [duration, setDuration] = useState(recording.duration_ms == null ? "" : String(recording.duration_ms));

  const save = useMutation({
    mutationFn: () => {
      const body: S["RecordingPatch"] = {};
      if (title && JSON.stringify(title) !== JSON.stringify(recording.title ?? null)) body.title = title;
      if (duration !== "" && Number(duration) !== recording.duration_ms) body.duration_ms = Number(duration);
      return unwrap(
        library.PATCH("/v2/recordings/{recording_id}", { params: { path: { recording_id: recording.id } }, body }),
      );
    },
    onSuccess: () => {
      toast("Recording saved");
      onSaved();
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
        <LocalizedEditor defaultValue={recording.title ?? undefined} onChange={setTitle} />
      </Field>
      <Field label="Duration (ms)">
        <Input type="number" min={0} value={duration} onChange={(e) => setDuration(e.target.value)} />
      </Field>
      <ErrorBox error={save.error} />
      <FormActions onCancel={onClose} submitLabel="Save" pending={save.isPending} />
    </form>
  );
}
