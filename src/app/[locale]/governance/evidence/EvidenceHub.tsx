"use client";

import { useMemo, useState } from "react";
import { FileText, LinkIcon, Search, Download, RefreshCw } from "lucide-react";
import { Card, StatusChip } from "@/components/ui";

type EvidenceRow = {
  id: string;
  label: string;
  href: string | null;
  source: string | null;
  kind: "file" | "link";
  status: "pending" | "uploaded" | "verified" | "rejected";
  control: string;
  category: string;
  uploadedAt: string;
};

const PROVIDER_LABELS: Record<string, string> = {
  m365: "Microsoft 365",
  azure: "Microsoft Azure",
  sharepoint: "SharePoint",
  google: "Google Workspace",
  jira: "Jira",
  servicenow: "ServiceNow",
  aws: "AWS",
  manual: "CSV import",
};

const STATUS_TONE: Record<EvidenceRow["status"], "ok" | "risk" | "bad"> = {
  verified: "ok",
  uploaded: "ok",
  pending: "risk",
  rejected: "bad",
};

export function EvidenceHub({ items }: { items: EvidenceRow[] }) {
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("all");

  const categories = useMemo(
    () => [...new Set(items.map((i) => i.category))].sort(),
    [items],
  );

  const filtered = items.filter((i) => {
    if (category !== "all" && i.category !== category) return false;
    if (q && !`${i.label} ${i.control}`.toLowerCase().includes(q.toLowerCase()))
      return false;
    return true;
  });

  const grouped = useMemo(() => {
    const m = new Map<string, EvidenceRow[]>();
    for (const i of filtered) {
      const arr = m.get(i.category) ?? [];
      arr.push(i);
      m.set(i.category, arr);
    }
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [filtered]);

  if (items.length === 0) {
    return (
      <Card className="mt-8 text-center">
        <p className="text-muted-foreground text-sm">
          No evidence uploaded yet. Attach evidence to controls in your
          assessment to populate the hub.
        </p>
      </Card>
    );
  }

  return (
    <div className="mt-8 flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative max-w-xs flex-1">
          <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search evidence…"
            aria-label="Search evidence"
            className="border-border bg-card h-9 w-full rounded-full border pr-3 pl-9 text-sm"
          />
        </div>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          aria-label="Filter by area"
          className="border-border bg-card rounded-btn h-9 border px-3 text-sm font-medium"
        >
          <option value="all">All areas</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <span className="text-muted-foreground ml-auto text-sm">
          {filtered.length} of {items.length}
        </span>
      </div>

      {grouped.map(([cat, rows]) => (
        <Card key={cat}>
          <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
            {cat} · {rows.length}
          </p>
          <ul className="mt-3 divide-y divide-[var(--border)]">
            {rows.map((r) => (
              <li
                key={r.id}
                className="flex items-center gap-3 py-2.5 text-sm first:pt-0"
              >
                {r.kind === "file" ? (
                  <FileText className="text-muted-foreground h-4 w-4 shrink-0" />
                ) : (
                  <LinkIcon className="text-muted-foreground h-4 w-4 shrink-0" />
                )}
                <span className="min-w-0 flex-1 truncate font-medium">
                  {r.label}
                </span>
                <span className="text-muted-foreground hidden max-w-[16rem] min-w-0 truncate sm:block">
                  {r.control}
                </span>
                <StatusChip tone={STATUS_TONE[r.status]}>{r.status}</StatusChip>
                <span className="text-text-tertiary hidden text-xs tabular-nums md:block">
                  {r.uploadedAt}
                </span>
                {r.href ? (
                  <a
                    href={r.href}
                    target="_blank"
                    rel="noreferrer"
                    className="text-primary inline-flex shrink-0 items-center gap-1 text-xs font-semibold"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {r.kind === "file" ? "Open" : "View"}
                  </a>
                ) : r.source ? (
                  <span className="text-text-tertiary inline-flex shrink-0 items-center gap-1 text-xs">
                    <RefreshCw className="h-3.5 w-3.5" />
                    Auto-collected · {PROVIDER_LABELS[r.source] ?? r.source}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </div>
  );
}
