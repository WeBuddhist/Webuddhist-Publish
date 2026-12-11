"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { unwrap } from "@/lib/api";
import { library } from "@/lib/library/client";
import type { components } from "@/lib/library/schema";
import { ConfirmDelete } from "@/components/confirm-delete";
import { useToast } from "@/components/toast";
import { Button, Card, ErrorBox, Field, Id, Input, PageHeader } from "@/components/ui";

type Application = components["schemas"]["ApplicationResponse"];

export default function ApplicationsPage() {
  const toast = useToast();
  const [name, setName] = useState("");
  const [created, setCreated] = useState<Application[]>([]);
  const [deleteId, setDeleteId] = useState("");

  const create = useMutation({
    mutationFn: () => unwrap(library.POST("/v2/applications", { body: { name: name.trim() } })),
    onSuccess: (app) => {
      toast(`Application “${app.name}” created`);
      setCreated((list) => [app, ...list]);
      setName("");
    },
  });

  return (
    <>
      <PageHeader
        title="Applications"
        description="Apps that read the library (for example webuddhist). Tags and categories belong to an application, and API keys can be bound to one."
      />
      <div className="mb-6 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
        Managing applications needs an API key that isn&apos;t bound to an application. With a bound key the library
        answers “Application administration requires an unbound API key”. The library has no way to list applications,
        so keep the IDs you create.
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Create application">
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              create.mutate();
            }}
          >
            <Field label="Name" required>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. webuddhist" />
            </Field>
            <ErrorBox error={create.error} />
            <div>
              <Button type="submit" variant="primary" disabled={!name.trim() || create.isPending}>
                {create.isPending ? "Creating…" : "Create"}
              </Button>
            </div>
          </form>
          {created.length > 0 && (
            <ul className="mt-4 flex flex-col gap-2 text-sm">
              {created.map((a) => (
                <li key={a.id} className="flex items-center gap-2">
                  <span className="font-medium">{a.name}</span>
                  <Id value={a.id} />
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Delete application">
          <div className="flex flex-col gap-3">
            <Field label="Application ID" hint="The library only deletes an application nothing uses.">
              <Input value={deleteId} onChange={(e) => setDeleteId(e.target.value)} />
            </Field>
            <div>
              {deleteId.trim() ? (
                <ConfirmDelete
                  size="md"
                  label="Delete application"
                  what={`the application ${deleteId.trim()}`}
                  onDelete={() =>
                    unwrap(
                      library.DELETE("/v2/applications/{application_id}", {
                        params: { path: { application_id: deleteId.trim() } },
                      }),
                    )
                  }
                  onDone={() => {
                    setCreated((list) => list.filter((a) => a.id !== deleteId.trim()));
                    setDeleteId("");
                  }}
                />
              ) : (
                <Button disabled>Delete application</Button>
              )}
            </div>
          </div>
        </Card>
      </div>
    </>
  );
}
