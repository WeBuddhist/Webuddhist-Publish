"use client";

import { useState } from "react";
import { api, library } from "@/lib/library/client";
import { ConfirmDelete } from "@/components/confirm-delete";
import { QueryTable } from "@/components/query-table";
import { useToast } from "@/components/toast";
import { Button, Card, ErrorBox, Field, Id, Input, PageHeader, Td } from "@/components/ui";

export default function ApplicationsPage() {
  const toast = useToast();
  const [name, setName] = useState("");
  const applications = api.useQuery("get", "/v2/applications");
  const create = api.useMutation("post", "/v2/applications", {
    onSuccess: (application) => {
      toast(`Application “${application.name}” created`);
      setName("");
    },
  });

  return (
    <>
      <PageHeader
        title="Applications"
        description="Apps that read the library (for example webuddhist). Tags and categories belong to an application, and API keys can be bound to one. Managing applications needs an admin key."
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <Card title={applications.data ? `${applications.data.length} applications` : "Applications"}>
          <QueryTable
            query={applications}
            items={applications.data}
            head={["ID", "Name", ""]}
            empty="No applications yet."
          >
            {(a) => (
              <tr key={a.id}>
                <Td>
                  <Id value={a.id} />
                </Td>
                <Td>{a.name}</Td>
                <Td className="text-right">
                  <ConfirmDelete
                    what={`the application “${a.id}”`}
                    onDelete={() =>
                      library.DELETE("/v2/applications/{application_id}", {
                        params: { path: { application_id: a.id } },
                      })
                    }
                  >
                    <p>The library refuses while it has categories, tags or API keys.</p>
                  </ConfirmDelete>
                </Td>
              </tr>
            )}
          </QueryTable>
        </Card>

        <Card title="Create application">
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              create.mutate({ body: { name: name.trim() } });
            }}
          >
            <Field label="Name" required hint="Letters, numbers, - _ . and : only. It is also the ID.">
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. webuddhist" />
            </Field>
            <ErrorBox error={create.error} />
            <Button type="submit" variant="primary" disabled={!name.trim() || create.isPending}>
              {create.isPending ? "Creating…" : "Create"}
            </Button>
          </form>
        </Card>
      </div>
    </>
  );
}
