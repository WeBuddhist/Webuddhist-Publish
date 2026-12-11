"use client";

import { useState } from "react";
import { ROLES } from "@/lib/enums";
import type { components } from "@/lib/library/schema";
import { displayLocalized } from "@/lib/localized";
import { PersonPicker } from "./pickers";
import { Badge, Button, Input, Select } from "./ui";

type S = components["schemas"];
export type ContributionInput = S["ContributionInputItem"];
type ContributionOutput = S["ContributionOutputItem"];
type Role = S["ContributorRole"];

type Row = {
  key: number;
  type: "person" | "ai";
  /** Person ID, or the AI model name. */
  id: string | null;
  bdrcId: string;
  /** Person given by BDRC ID instead of a library person. */
  useBdrc: boolean;
  role: Role;
};

let nextKey = 0;

export function toContributionInputs(items: ContributionOutput[] | null | undefined): ContributionInput[] {
  return (items ?? []).map((c) =>
    c.type === "ai"
      ? { type: "ai", id: c.id, role: c.role }
      : { type: "person", id: c.id ?? null, bdrc_id: c.bdrc_id ?? null, role: c.role },
  );
}

function toRow(c: ContributionInput): Row {
  return c.type === "ai"
    ? { key: nextKey++, type: "ai", id: c.id, bdrcId: "", useBdrc: false, role: c.role }
    : {
        key: nextKey++,
        type: "person",
        id: c.id ?? null,
        bdrcId: c.bdrc_id ?? "",
        useBdrc: !c.id && !!c.bdrc_id,
        role: c.role,
      };
}

function toInput(r: Row): ContributionInput | null {
  if (r.type === "ai") return r.id?.trim() ? { type: "ai", id: r.id.trim(), role: r.role } : null;
  if (r.useBdrc) return r.bdrcId.trim() ? { type: "person", bdrc_id: r.bdrcId.trim(), role: r.role } : null;
  return r.id ? { type: "person", id: r.id, role: r.role } : null;
}

/** Edits who contributed (person or AI) and in what role. Uncontrolled. */
export function ContributionsEditor({
  defaultValue,
  onChange,
  roles = ROLES,
}: {
  defaultValue?: ContributionInput[];
  onChange: (value: ContributionInput[]) => void;
  /** Roles to offer; the first one is used for new rows. */
  roles?: Role[];
}) {
  const [rows, setRows] = useState<Row[]>(() => (defaultValue ?? []).map(toRow));

  const commit = (next: Row[]) => {
    setRows(next);
    onChange(next.map(toInput).filter((c): c is ContributionInput => c !== null));
  };
  const update = (key: number, patch: Partial<Row>) =>
    commit(rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  return (
    <div className="flex flex-col gap-2">
      {rows.map((r) => (
        <div key={r.key} className="flex flex-wrap items-start gap-2 rounded-md border border-zinc-200 p-2">
          <Select
            aria-label="Contributor type"
            className="w-28"
            value={r.type}
            onChange={(e) => update(r.key, { type: e.target.value as Row["type"], id: null, bdrcId: "", useBdrc: false })}
          >
            <option value="person">Person</option>
            <option value="ai">AI</option>
          </Select>
          <Select
            aria-label="Role"
            className="w-36"
            value={r.role}
            onChange={(e) => update(r.key, { role: e.target.value as Role })}
          >
            {roles.map((role) => (
              <option key={role} value={role}>
                {role}
              </option>
            ))}
          </Select>
          <div className="min-w-64 flex-1">
            {r.type === "ai" ? (
              <Input
                placeholder="Model name, e.g. claude-opus-5-5"
                value={r.id ?? ""}
                onChange={(e) => update(r.key, { id: e.target.value })}
              />
            ) : r.useBdrc ? (
              <Input
                placeholder="BDRC person ID, e.g. P64"
                value={r.bdrcId}
                onChange={(e) => update(r.key, { bdrcId: e.target.value })}
              />
            ) : (
              <PersonPicker value={r.id} onChange={(id) => update(r.key, { id })} />
            )}
          </div>
          {r.type === "person" && !r.id && (
            <Button
              size="sm"
              variant="ghost"
              className="mt-1"
              onClick={() => update(r.key, { useBdrc: !r.useBdrc, id: null, bdrcId: "" })}
            >
              {r.useBdrc ? "Pick person" : "Use BDRC ID"}
            </Button>
          )}
          <Button
            size="sm"
            variant="dangerGhost"
            className="mt-1"
            onClick={() => commit(rows.filter((x) => x.key !== r.key))}
          >
            Remove
          </Button>
        </div>
      ))}
      <div>
        <Button
          size="sm"
          onClick={() => commit([...rows, { key: nextKey++, type: "person", id: null, bdrcId: "", useBdrc: false, role: roles[0] }])}
        >
          + Add contributor
        </Button>
      </div>
    </div>
  );
}

/** Read-only list of contributions. */
export function ContributionsList({ items }: { items: ContributionOutput[] | null | undefined }) {
  if (!items?.length) return <span className="text-zinc-400">—</span>;
  return (
    <ul className="flex flex-col gap-1">
      {items.map((c, i) => (
        <li key={`${c.type}-${c.id ?? ""}-${c.role}-${i}`} className="flex items-center gap-2">
          <Badge>{c.role}</Badge>
          {c.type === "ai" ? (
            <span>
              AI: <code className="font-mono text-xs">{c.id}</code>
            </span>
          ) : (
            <span>
              {displayLocalized(c.name, c.id ?? c.bdrc_id ?? "?")}
              {c.bdrc_id && <span className="ml-1 font-mono text-xs text-zinc-500">{c.bdrc_id}</span>}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}
