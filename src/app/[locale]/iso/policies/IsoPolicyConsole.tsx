"use client";

import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { Button, Input, Badge, TableCard } from "@/components/ui";
import { Sparkles, Download, Trash2, RefreshCw } from "lucide-react";
import type { IsoPolicyGroup } from "@/content/iso-policy-catalog";
import { csrfHeaders } from "@/lib/csrf";

type Entry = {
  key: string;
  title: string;
  purpose: string;
  group: IsoPolicyGroup;
  annexRefs: string[];
  reviewCadence: string;
};
type Doc = {
  id: string;
  source: "generated" | "uploaded";
  status: "draft" | "in_review" | "approved" | "needs_update";
  version: number;
  updatedAt: string;
  reviewDueAt: string | null;
  overdue: boolean;
  ownerName: string | null;
  generatedMode: string | null;
};
type Row = { entry: Entry; doc: Doc | null };

const STATUSES = ["draft", "in_review", "approved", "needs_update"] as const;
const STATUS_LABEL: Record<string, string> = {
  draft: "Draft",
  in_review: "In review",
  approved: "Approved",
  needs_update: "Needs update",
};
const STATUS_VARIANT: Record<string, "neutral" | "warning" | "danger"> = {
  draft: "neutral",
  in_review: "warning",
  approved: "neutral",
  needs_update: "danger",
};

const GROUP_ORDER: IsoPolicyGroup[] = [
  "Management system",
  "Organizational",
  "People",
  "Physical",
  "Technological",
];

function provenance(doc: Doc): string {
  if (doc.source === "uploaded") return "Uploaded";
  return doc.generatedMode === "ai" ? "AI" : "Rule";
}

export function IsoPolicyConsole({ items }: { items: Row[] }) {
  const router = useRouter();
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function generate(key: string) {
    setBusyKey(key);
    setError(null);
    try {
      const res = await fetch("/api/iso/policies", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ key }),
      });
      if (res.ok) router.refresh();
    } catch (e) {
      console.error(`Failed to generate policy ${key}`, e);
      setError(e instanceof Error ? e.message : "Failed to generate policy.");
    } finally {
      setBusyKey(null);
    }
  }
  async function patch(key: string, data: Record<string, unknown>) {
    setBusyKey(key);
    setError(null);
    try {
      const res = await fetch(`/api/iso/policies/${key}`, {
        method: "PATCH",
        headers: { ...csrfHeaders(), "content-type": "application/json" },
        body: JSON.stringify(data),
      });
      if (res.ok) router.refresh();
    } catch (e) {
      console.error(`Failed to patch policy ${key}`, e);
      setError(e instanceof Error ? e.message : "Failed to update policy.");
    } finally {
      setBusyKey(null);
    }
  }
  async function remove(key: string) {
    setBusyKey(key);
    setError(null);
    try {
      const res = await fetch(`/api/iso/policies/${key}`, {
        method: "DELETE",
        headers: { ...csrfHeaders() },
      });
      if (res.ok) router.refresh();
    } catch (e) {
      console.error(`Failed to remove policy ${key}`, e);
      setError(e instanceof Error ? e.message : "Failed to remove policy.");
    } finally {
      setBusyKey(null);
    }
  }

  const groups = GROUP_ORDER.filter((g) =>
    items.some((i) => i.entry.group === g),
  );

  return (
    <div className="flex flex-col gap-6">
      {error && <p className="text-danger text-sm">{error}</p>}
      {groups.map((group) => (
        <div key={group}>
          <h2 className="text-text-tertiary mb-2 text-[11px] font-semibold tracking-wide uppercase">
            {group}
          </h2>
          <TableCard>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-surface-muted/60 border-border text-text-tertiary border-b text-left text-[11px] tracking-wide uppercase">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Policy</th>
                    <th className="px-4 py-3 font-semibold">Owner</th>
                    <th className="px-4 py-3 font-semibold">Review</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody className="divide-border divide-y">
                  {items
                    .filter((i) => i.entry.group === group)
                    .map(({ entry, doc }) => {
                      const busy = busyKey === entry.key;
                      return (
                        <tr
                          key={entry.key}
                          className="hover:bg-surface-muted/60 align-top transition"
                        >
                          <td className="px-4 py-3">
                            <p className="font-medium">{entry.title}</p>
                            <p className="text-muted-foreground max-w-[34rem] text-xs">
                              {entry.purpose}
                            </p>
                            <p className="text-muted-foreground mt-0.5 font-mono text-xs">
                              {entry.annexRefs.join(", ")}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            {doc ? (
                              <Input
                                defaultValue={doc.ownerName ?? ""}
                                aria-label="Owner"
                                placeholder="—"
                                disabled={busy}
                                onBlur={(e) => {
                                  const v = e.target.value.trim();
                                  if (v !== (doc.ownerName ?? ""))
                                    patch(entry.key, { ownerName: v || null });
                                }}
                                className="w-36"
                              />
                            ) : (
                              <span className="text-text-tertiary text-xs">
                                —
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs">
                            {doc ? (
                              <div className="flex flex-col gap-0.5">
                                <span
                                  className={
                                    doc.overdue
                                      ? "text-danger font-medium"
                                      : "text-muted-foreground"
                                  }
                                >
                                  {doc.reviewDueAt ?? "not scheduled"}
                                  {doc.overdue ? " · overdue" : ""}
                                </span>
                                <span className="text-text-tertiary">
                                  {entry.reviewCadence}
                                </span>
                              </div>
                            ) : (
                              <span className="text-text-tertiary">
                                {entry.reviewCadence}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            {doc ? (
                              <div className="flex flex-col items-start gap-1">
                                <select
                                  value={doc.status}
                                  disabled={busy}
                                  aria-label="Status"
                                  onChange={(e) =>
                                    patch(entry.key, { status: e.target.value })
                                  }
                                  className="border-border bg-card rounded-btn border px-2 py-1 text-xs"
                                >
                                  {STATUSES.map((s) => (
                                    <option key={s} value={s}>
                                      {STATUS_LABEL[s]}
                                    </option>
                                  ))}
                                </select>
                                <Badge variant={STATUS_VARIANT[doc.status]}>
                                  {provenance(doc)} · v{doc.version}
                                </Badge>
                              </div>
                            ) : (
                              <span className="text-text-tertiary text-xs">
                                Not created
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-2">
                              {doc && (
                                <a
                                  href={`/api/iso/policies/${entry.key}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-xs"
                                  title="Open PDF"
                                >
                                  <Download className="h-3.5 w-3.5" /> PDF
                                </a>
                              )}
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => generate(entry.key)}
                                disabled={busy}
                              >
                                {doc ? (
                                  <>
                                    <RefreshCw className="mr-1 h-3.5 w-3.5" />
                                    {busy ? "…" : "Regenerate"}
                                  </>
                                ) : (
                                  <>
                                    <Sparkles className="mr-1 h-3.5 w-3.5" />
                                    {busy ? "…" : "Generate"}
                                  </>
                                )}
                              </Button>
                              {doc && (
                                <button
                                  type="button"
                                  onClick={() => remove(entry.key)}
                                  disabled={busy}
                                  className="text-danger inline-flex items-center text-xs"
                                  aria-label="Delete policy"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </TableCard>
        </div>
      ))}
    </div>
  );
}
