"use client";

import { useState } from "react";
import { useRouter, Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui";
import { ChevronLeft, ChevronRight, ArrowUpRight } from "lucide-react";
import type { Nonconformity } from "@/lib/iso/capa";
import { csrfHeaders } from "@/lib/csrf";

const classTone = (c: string): "danger" | "warning" | "neutral" => {
  if (c === "major" || c === "high") return "danger";
  if (c === "minor" || c === "medium") return "warning";
  return "neutral";
};

const COLUMNS = [
  { key: "open", label: "Open", rail: "bg-warning" },
  { key: "in_progress", label: "In progress", rail: "bg-primary" },
  { key: "closed", label: "Closed", rail: "bg-success" },
] as const;

// External findings move 1:1 across the three columns.
const EXTERNAL_STATUS = ["open", "acknowledged", "resolved"] as const;

function bucketIndex(n: Nonconformity): number {
  if (n.source === "internal") {
    return n.status === "open" ? 0 : n.status === "in_progress" ? 1 : 2;
  }
  return n.status === "open" ? 0 : n.status === "acknowledged" ? 1 : 2;
}

export function IsoCapaBoard({ items }: { items: Nonconformity[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);

  async function move(n: Nonconformity, dir: -1 | 1) {
    if (n.source !== "external") return;
    const next = Math.min(2, Math.max(0, bucketIndex(n) + dir));
    if (next === bucketIndex(n)) return;
    setBusy(n.id);
    try {
      const res = await fetch(`/api/iso/external-findings/${n.id}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ status: EXTERNAL_STATUS[next] }),
      });
      if (res.ok) router.refresh();
    } catch (e) {
      console.error(e);
    } finally {
      setBusy(null);
    }
  }

  if (items.length === 0) {
    return (
      <div className="rounded-card border-border bg-card text-muted-foreground border p-12 text-center text-sm">
        No nonconformities recorded. Findings raised in internal audits or by
        external auditors will appear here.
      </div>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {COLUMNS.map((col, ci) => {
        const cards = items.filter((n) => bucketIndex(n) === ci);
        return (
          <div
            key={col.key}
            className="border-border bg-surface-muted/40 rounded-card flex min-h-[11rem] flex-col gap-2 border p-2.5"
          >
            <div className="flex items-center gap-2 px-1.5 py-1">
              <span
                className={`h-2 w-2 rounded-full ${col.rail}`}
                aria-hidden
              />
              <span className="text-sm font-semibold">{col.label}</span>
              <span className="text-text-tertiary text-xs tabular-nums">
                {cards.length}
              </span>
            </div>
            {cards.length === 0 ? (
              <div className="text-text-tertiary flex flex-1 items-center justify-center px-1.5 py-6 text-center text-xs">
                Nothing here
              </div>
            ) : (
              cards.map((n) => (
                <div
                  key={`${n.source}-${n.id}`}
                  className={`rounded-card bg-card border p-3 ${
                    n.overdue ? "border-danger/40" : "border-border"
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant={classTone(n.classification)}>
                      {n.classification}
                    </Badge>
                    <span className="text-primary font-mono text-xs font-semibold">
                      {n.ref}
                    </span>
                  </div>
                  <p className="mt-2 text-[13px] leading-snug">
                    {n.description}
                  </p>
                  <p className="text-text-tertiary mt-2 text-xs">
                    {n.source === "internal"
                      ? "Internal audit"
                      : "External auditor"}
                    {n.owner ? ` · ${n.owner}` : ""}
                    {n.dueDate
                      ? ` · ${n.overdue ? "overdue " : "due "}${n.dueDate}`
                      : ""}
                  </p>
                  <div className="mt-2.5 flex items-center justify-between">
                    {n.source === "external" ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          aria-label="Move left"
                          disabled={busy === n.id || ci === 0}
                          onClick={() => move(n, -1)}
                          className="border-border text-muted-foreground hover:bg-surface-muted rounded-btn border p-1 disabled:opacity-30"
                        >
                          <ChevronLeft className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Move right"
                          disabled={busy === n.id || ci === 2}
                          onClick={() => move(n, 1)}
                          className="border-border text-muted-foreground hover:bg-surface-muted rounded-btn border p-1 disabled:opacity-30"
                        >
                          <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <Link
                        href="/iso/internal-audit"
                        className="text-primary inline-flex items-center gap-1 text-xs font-semibold"
                      >
                        Manage CAPA <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        );
      })}
    </div>
  );
}
