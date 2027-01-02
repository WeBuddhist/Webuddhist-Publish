"use client";

import { useState } from "react";
import { api, library } from "@/lib/library/client";
import { useLanguages } from "@/lib/queries";
import { ConfirmDelete } from "@/components/confirm-delete";
import { QueryTable } from "@/components/query-table";
import { useToast } from "@/components/toast";
import { Button, Card, ErrorBox, Field, Input, PageHeader, Td } from "@/components/ui";

export default function LanguagesPage() {
  const languages = useLanguages();
  const toast = useToast();
  const [code, setCode] = useState("");
  const [name, setName] = useState("");

  const create = api.useMutation("post", "/v2/languages", {
    onSuccess: (lang) => {
      toast(`Added ${lang.name} (${lang.code})`);
      setCode("");
      setName("");
    },
  });

  return (
    <>
      <PageHeader title="Languages" description="Language codes used for texts and for localized titles." />
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <Card title={languages.data ? `${languages.data.length} languages` : "Languages"}>
          <QueryTable query={languages} items={languages.data} head={["Code", "Name", ""]} empty="No languages yet.">
            {(l) => (
              <tr key={l.code}>
                <Td className="font-mono">{l.code}</Td>
                <Td>{l.name}</Td>
                <Td className="text-right">
                  <ConfirmDelete
                    what={`the language “${l.name}” (${l.code})`}
                    onDelete={() => library.DELETE("/v2/languages/{code}", { params: { path: { code: l.code } } })}
                  >
                    <p>The library refuses to delete a language that is still used or has variants.</p>
                  </ConfirmDelete>
                </Td>
              </tr>
            )}
          </QueryTable>
        </Card>

        <Card title="Add language">
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              create.mutate({ body: { code: code.trim(), name: name.trim() } });
            }}
          >
            <Field label="Code" required hint="e.g. bo, or zh-Hant for a variant of zh">
              <Input value={code} onChange={(e) => setCode(e.target.value)} required />
            </Field>
            <Field label="Name" required>
              <Input value={name} onChange={(e) => setName(e.target.value)} required />
            </Field>
            <ErrorBox error={create.error} />
            <Button type="submit" variant="primary" disabled={create.isPending || !code.trim() || !name.trim()}>
              {create.isPending ? "Adding…" : "Add language"}
            </Button>
          </form>
        </Card>
      </div>
    </>
  );
}
