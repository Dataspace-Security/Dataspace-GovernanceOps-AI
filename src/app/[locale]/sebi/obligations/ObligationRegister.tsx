"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Button, StatusChip } from "@/components/ui";
import type { DueStatus } from "@/lib/sebi/obligations";
import { csrfHeaders } from "@/lib/csrf";

export type ObligationEvidence = {
  id: string;
  kind: "file" | "link";
  label: string;
  url: string | null;
};

export type ObligationRow = {
  key: string;
  title: string;
  description: string;
  cadence: string;
  standardCodes: string[];
  clause: string;
  owner: string;
  lastCompletedAt: string | null; // ISO
  nextDueAt: string | null; // ISO
  status: DueStatus;
  evidence: ObligationEvidence[];
};

const STATUS_LABEL: Record<DueStatus, string> = {
  overdue: "Overdue",
  due_soon: "Due soon",
  not_started: "Not started",
  ok: "On track",
  ongoing: "Continuous",
  event: "Event-driven",
};

const STATUS_TONE: Record<DueStatus, "ok" | "risk" | "bad" | "idle"> = {
  overdue: "bad",
  due_soon: "risk",
  not_started: "risk",
  ok: "ok",
  ongoing: "ok",
  event: "idle",
};

const CADENCE_LABEL: Record<string, string> = {
  continuous: "Continuous",
  quarterly: "Quarterly",
  half_yearly: "Half-yearly",
  annual: "Annual",
  event_driven: "Event-driven",
  per_release: "Per release",
};

function fmt(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString();
}

export function ObligationRegister({ rows }: { rows: ObligationRow[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  async function markComplete(key: string) {
    setBusy(key);
    try {
      const res = await fetch("/api/sebi/obligations", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ obligationKey: key, markComplete: true }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Failed");
      toast.success("Marked complete");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mt-6 overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="text-text-tertiary border-border border-b text-left text-xs">
            <th className="py-2 pr-3 font-medium">Obligation</th>
            <th className="py-2 pr-3 font-medium">Cadence</th>
            <th className="py-2 pr-3 font-medium">Status</th>
            <th className="py-2 pr-3 font-medium">Last done</th>
            <th className="py-2 pr-3 font-medium">Next due</th>
            <th className="py-2 pr-3 font-medium">Evidence</th>
            <th className="py-2 pr-3 font-medium">Owner</th>
            <th className="py-2 pr-3 font-medium">Action</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <ObligationRowView
              key={r.key}
              row={r}
              busy={busy === r.key}
              expanded={open === r.key}
              onToggle={() => setOpen(open === r.key ? null : r.key)}
              onMarkComplete={() => markComplete(r.key)}
              onChanged={() => router.refresh()}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ObligationRowView({
  row: r,
  busy,
  expanded,
  onToggle,
  onMarkComplete,
  onChanged,
}: {
  row: ObligationRow;
  busy: boolean;
  expanded: boolean;
  onToggle: () => void;
  onMarkComplete: () => void;
  onChanged: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [linkUrl, setLinkUrl] = useState("");
  const [uploading, setUploading] = useState(false);

  async function addFile(file: File) {
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(
        `/api/sebi/obligations/${encodeURIComponent(r.key)}/evidence`,
        { method: "POST", headers: { ...csrfHeaders() }, body: fd },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Upload failed");
      toast.success("Evidence attached");
      onChanged();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function addLink() {
    const url = linkUrl.trim();
    if (!url) return;
    setUploading(true);
    try {
      const res = await fetch(
        `/api/sebi/obligations/${encodeURIComponent(r.key)}/evidence`,
        {
          method: "POST",
          headers: { ...csrfHeaders(), "Content-Type": "application/json" },
          body: JSON.stringify({ kind: "link", url }),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Failed");
      toast.success("Link attached");
      setLinkUrl("");
      onChanged();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setUploading(false);
    }
  }

  async function removeEvidence(id: string) {
    setUploading(true);
    try {
      const res = await fetch(
        `/api/sebi/obligations/${encodeURIComponent(r.key)}/evidence?evidenceId=${encodeURIComponent(id)}`,
        { method: "DELETE", headers: { ...csrfHeaders() } },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Failed");
      toast.success("Evidence removed");
      onChanged();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setUploading(false);
    }
  }

  return (
    <>
      <tr className="border-border/60 border-b align-top">
        <td className="py-3 pr-3">
          <p className="font-medium">{r.title}</p>
          <p className="text-muted-foreground mt-0.5 max-w-md text-xs">
            {r.description}
          </p>
          <p className="text-text-tertiary mt-1 text-[11px]">
            {r.standardCodes.join(", ")} · TOR {r.clause}
          </p>
        </td>
        <td className="text-muted-foreground py-3 pr-3 whitespace-nowrap">
          {CADENCE_LABEL[r.cadence] ?? r.cadence}
        </td>
        <td className="py-3 pr-3">
          <StatusChip tone={STATUS_TONE[r.status]}>
            {STATUS_LABEL[r.status]}
          </StatusChip>
        </td>
        <td className="text-muted-foreground py-3 pr-3 whitespace-nowrap">
          {fmt(r.lastCompletedAt)}
        </td>
        <td className="text-muted-foreground py-3 pr-3 whitespace-nowrap">
          {fmt(r.nextDueAt)}
        </td>
        <td className="py-3 pr-3 whitespace-nowrap">
          <button
            type="button"
            onClick={onToggle}
            className="text-primary text-xs font-medium hover:underline"
          >
            {r.evidence.length > 0
              ? `${r.evidence.length} file${r.evidence.length === 1 ? "" : "s"}`
              : "Attach"}
            {expanded ? " ▾" : " ▸"}
          </button>
        </td>
        <td className="text-muted-foreground py-3 pr-3 whitespace-nowrap">
          {r.owner}
        </td>
        <td className="py-3 pr-3">
          <Button
            size="sm"
            variant="secondary"
            disabled={busy}
            onClick={onMarkComplete}
          >
            {busy ? "…" : "Mark done"}
          </Button>
        </td>
      </tr>
      {expanded && (
        <tr className="border-border/60 border-b">
          <td colSpan={8} className="bg-muted/30 px-3 py-3">
            <p className="text-text-tertiary mb-2 text-xs font-semibold tracking-wide uppercase">
              Evidence
            </p>
            {r.evidence.length === 0 ? (
              <p className="text-muted-foreground text-xs">
                No evidence attached yet.
              </p>
            ) : (
              <ul className="mb-3 flex flex-col gap-1">
                {r.evidence.map((e) => (
                  <li
                    key={e.id}
                    className="flex items-center justify-between gap-3 text-xs"
                  >
                    <span className="truncate">
                      <span className="text-text-tertiary mr-2 uppercase">
                        {e.kind}
                      </span>
                      {e.kind === "link" && e.url ? (
                        <a
                          href={e.url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-primary hover:underline"
                        >
                          {e.label}
                        </a>
                      ) : (
                        e.label
                      )}
                    </span>
                    <button
                      type="button"
                      disabled={uploading}
                      onClick={() => removeEvidence(e.id)}
                      className="text-danger shrink-0 hover:underline"
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileRef}
                type="file"
                className="hidden"
                onChange={(ev) => {
                  const f = ev.target.files?.[0];
                  if (f) addFile(f);
                }}
              />
              <Button
                size="sm"
                variant="secondary"
                disabled={uploading}
                onClick={() => fileRef.current?.click()}
              >
                {uploading ? "…" : "Upload file"}
              </Button>
              <input
                type="url"
                value={linkUrl}
                onChange={(ev) => setLinkUrl(ev.target.value)}
                placeholder="https://link-to-evidence"
                className="border-border focus:ring-primary/30 min-w-[200px] flex-1 rounded-md border px-2 py-1 text-xs focus:ring-2 focus:outline-none"
              />
              <Button
                size="sm"
                variant="secondary"
                disabled={uploading || !linkUrl.trim()}
                onClick={addLink}
              >
                Add link
              </Button>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}
