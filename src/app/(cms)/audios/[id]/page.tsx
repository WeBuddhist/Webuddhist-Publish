"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { unwrap } from "@/lib/api";
import { LICENSES } from "@/lib/enums";
import { library } from "@/lib/library/client";
import { displayLocalized, type Localized } from "@/lib/localized";
import { useAudio, useText, useTextEditions } from "@/lib/queries";
import { ConfirmDelete } from "@/components/confirm-delete";
import { ContributionsList } from "@/components/contributions-editor";
import { editionLabel } from "@/components/edition-label";
import { LocalizedEditor } from "@/components/localized-editor";
import { Modal } from "@/components/modal";
import { RecordingsTable } from "@/components/recordings-table";
import { TextLink } from "@/components/refs";
import { useToast } from "@/components/toast";
import {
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
} from "@/components/ui";
import { AudioForm } from "../audio-form";

export default function AudioPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const audio = useAudio(id);
  const text = useText(audio.data?.text_id);
  const [editing, setEditing] = useState(false);
  const [uploading, setUploading] = useState(false);

  const recordings = useQuery({
    queryKey: ["audios", id, "recordings"],
    queryFn: () =>
      unwrap(library.GET("/v2/audios/{audio_id}/recordings", { params: { path: { audio_id: id } } })),
  });

  if (audio.isPending) return <Loading />;
  if (audio.error) return <ErrorBox error={audio.error} />;
  const a = audio.data;
  const title = displayLocalized(a.title, "Untitled audio");
  const textTitle = text.data ? displayLocalized(text.data.title) : "Text";
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ["audios"] });

  return (
    <>
      <PageHeader
        title={title}
        description="One performance of a text. Each recording is an uploaded file (version) of it."
        breadcrumbs={[
          { label: "Texts", href: "/texts" },
          { label: textTitle, href: `/texts/${a.text_id}` },
          { label: "Audio" },
        ]}
        actions={
          <>
            <Button onClick={() => setEditing(true)}>Edit</Button>
            <ConfirmDelete
              size="md"
              what={`the audio “${title}”`}
              onDelete={() => unwrap(library.DELETE("/v2/audios/{audio_id}", { params: { path: { audio_id: id } } }))}
              onDone={() => {
                refresh();
                router.push(`/texts/${a.text_id}`);
              }}
            >
              <p>The library refuses while the audio still has recordings: delete them first.</p>
            </ConfirmDelete>
          </>
        }
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Details">
          <DefinitionList
            items={[
              ["ID", <Id key="id" value={a.id} />],
              ["Text", <TextLink key="t" id={a.text_id} />],
              ["Language", <span key="l" className="font-mono">{a.language}</span>],
              ["License", LICENSES.find((l) => l.value === a.license)?.label ?? a.license],
              ["Date", a.date],
            ]}
          />
        </Card>
        <Card title="Performers">
          <ContributionsList items={a.contributions} />
        </Card>
      </div>

      <Card
        className="mt-6"
        title={recordings.data ? `Recordings (${recordings.data.length})` : "Recordings"}
        actions={
          <Button size="sm" variant="primary" onClick={() => setUploading(true)}>
            Upload recording
          </Button>
        }
      >
        {recordings.isPending && <Loading />}
        <ErrorBox error={recordings.error} />
        {recordings.data?.length === 0 && <Empty>No recordings yet.</Empty>}
        {!!recordings.data?.length && (
          <RecordingsTable
            recordings={recordings.data}
            actions={(r) => (
              <ConfirmDelete
                what="this recording"
                onDelete={() =>
                  unwrap(
                    library.DELETE("/v2/recordings/{recording_id}", { params: { path: { recording_id: r.id } } }),
                  )
                }
                onDone={refresh}
              >
                <p>Its cues are deleted too. The audio file itself stays in storage.</p>
              </ConfirmDelete>
            )}
          />
        )}
      </Card>

      <Modal open={editing} onClose={() => setEditing(false)} title="Edit audio" wide>
        {editing && <AudioForm textId={a.text_id} audio={a} onClose={() => setEditing(false)} onSaved={refresh} />}
      </Modal>
      <Modal open={uploading} onClose={() => setUploading(false)} title="Upload recording" wide>
        {uploading && (
          <UploadRecordingForm
            audioId={id}
            textId={a.text_id}
            onClose={() => setUploading(false)}
            onSaved={(recordingId) => {
              refresh();
              router.push(`/recordings/${recordingId}`);
            }}
          />
        )}
      </Modal>
    </>
  );
}

/** Content types the library accepts, by file extension (browsers don't always set one). */
const CONTENT_TYPES: Record<string, string> = {
  mp3: "audio/mpeg",
  wav: "audio/wav",
  m4a: "audio/mp4",
  ogg: "audio/ogg",
  flac: "audio/flac",
};

function withAudioType(file: File): File | null {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  const type = CONTENT_TYPES[ext];
  if (!type) return null;
  return file.type === type ? file : new File([file], file.name, { type });
}

/** Reads the file's length in the browser, so the duration can be filled in. */
function readDurationMs(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const player = new Audio();
    const done = (value: number | null) => {
      URL.revokeObjectURL(url);
      resolve(value);
    };
    player.preload = "metadata";
    player.onloadedmetadata = () => done(Number.isFinite(player.duration) ? Math.round(player.duration * 1000) : null);
    player.onerror = () => done(null);
    player.src = url;
  });
}

function UploadRecordingForm({
  audioId,
  textId,
  onClose,
  onSaved,
}: {
  audioId: string;
  textId: string;
  onClose: () => void;
  onSaved: (recordingId: string) => void;
}) {
  const toast = useToast();
  const editions = useTextEditions(textId);
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState<Localized | null>(null);
  const [duration, setDuration] = useState("");
  const [editionId, setEditionId] = useState("");

  const typed = file ? withAudioType(file) : null;

  const upload = useMutation({
    mutationFn: async () => {
      const metadata = {
        ...(title ? { title } : {}),
        ...(duration ? { duration_ms: Number(duration) } : {}),
        ...(editionId ? { edition_id: editionId } : {}),
      };
      const created = await unwrap(
        library.POST("/v2/audios/{audio_id}/recordings", {
          params: { path: { audio_id: audioId } },
          // The typed body says strings; the real form fields are a JSON string and the file.
          body: { metadata: JSON.stringify(metadata), file: "" },
          bodySerializer: () => {
            const form = new FormData();
            form.append("metadata", JSON.stringify(metadata));
            form.append("file", typed!);
            return form;
          },
        }),
      );
      return created.id;
    },
    onSuccess: (id) => {
      toast("Recording uploaded");
      onSaved(id);
      onClose();
    },
  });

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        upload.mutate();
      }}
    >
      <Field label="Audio file" required hint="mp3, wav, m4a, ogg or flac, up to 500 MB.">
        <Input
          type="file"
          accept=".mp3,.wav,.m4a,.ogg,.flac,audio/*"
          onChange={async (e) => {
            const f = e.target.files?.[0] ?? null;
            setFile(f);
            if (f) {
              const ms = await readDurationMs(f);
              if (ms !== null) setDuration(String(ms));
            }
          }}
        />
      </Field>
      {file && !typed && <p className="text-sm text-red-700">Unsupported file type: use mp3, wav, m4a, ogg or flac.</p>}
      <Field label="Version name" hint="Optional, e.g. “With music” or “Slow”.">
        <LocalizedEditor onChange={setTitle} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Duration (ms)" hint="Filled in from the file when the browser can read it.">
          <Input type="number" min={0} value={duration} onChange={(e) => setDuration(e.target.value)} />
        </Field>
        <Field label="Follows edition" hint="The edition its cues point into. You can set this later.">
          <Select value={editionId} onChange={(e) => setEditionId(e.target.value)}>
            <option value="">None yet</option>
            {editions.data?.map((ed) => (
              <option key={ed.id} value={ed.id}>
                {editionLabel(ed)} ({ed.id})
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <ErrorBox error={upload.error} />
      <FormActions
        onCancel={onClose}
        submitLabel="Upload"
        pending={upload.isPending}
        disabled={!typed}
      />
    </form>
  );
}
