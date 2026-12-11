"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { unwrap } from "@/lib/api";
import { library } from "@/lib/library/client";
import { useLanguages } from "@/lib/queries";
import { ConfirmDelete } from "@/components/confirm-delete";
import { useToast } from "@/components/toast";
import { Button, Card, Empty, ErrorBox, Field, Input, Loading, PageHeader, Table, Td } from "@/components/ui";

export default function LanguagesPage() {
  const languages = useLanguages();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [code, setCode] = useState("");
  const [name, setName] = useState("");

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["languages"] });

  const create = useMutation({
    mutationFn: () =>
      unwrap(library.POST("/v2/languages", { body: { code: code.trim(), name: name.trim() } })),
    onSuccess: (lang) => {
      toast(`Added ${lang.name} (${lang.code})`);
      setCode("");
      setName("");
      refresh();
    },
  });

  return (
    <>
      <PageHeader title="Languages" description="Language codes used for texts and for localized titles." />
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <Card title={languages.data ? `${languages.data.length} languages` : "Languages"}>
          {languages.isPending && <Loading />}
          <ErrorBox error={languages.error} />
          {languages.data?.length === 0 && <Empty>No languages yet.</Empty>}
          {!!languages.data?.length && (
            <Table head={["Code", "Name", ""]}>
              {languages.data.map((l) => (
                <tr key={l.code}>
                  <Td className="font-mono">{l.code}</Td>
                  <Td>{l.name}</Td>
                  <Td className="text-right">
                    <ConfirmDelete
                      what={`the language “${l.name}” (${l.code})`}
                      onDelete={() =>
                        unwrap(library.DELETE("/v2/languages/{code}", { params: { path: { code: l.code } } }))
                      }
                      onDone={refresh}
                    >
                      <p>The library refuses to delete a language that texts still use.</p>
                    </ConfirmDelete>
                  </Td>
                </tr>
              ))}
            </Table>
          )}
        </Card>

        <Card title="Add language">
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              create.mutate();
            }}
          >
            <Field label="Code" required hint="ISO code, e.g. bo, en, lzh">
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
