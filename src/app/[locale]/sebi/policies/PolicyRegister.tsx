"use client";

import { useRef, useState } from "react";
import toast from "react-hot-toast";
import {
  Sparkles,
  Upload,
  FileText,
  FileDown,
  Trash2,
  Eye,
  RefreshCw,
  UserCog,
} from "lucide-react";
import { Card, Button, StatusChip } from "@/components/ui";
import { cn } from "@/lib/utils";
import { csrfHeaders } from "@/lib/csrf";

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
  fileName: string | null;
};
type Entry = {
  key: string;
  title: string;
  purpose: string;
  fn: string;
  mandatedBy: string[];
  reviewCadence: string;
  sebiPolicyType?: string;
};
type Row = { entry: Entry; doc: Doc | null };
type Register = {
  items: Row[];
  summary: {
    total: number;
    inPlace: number;
    approved: number;
    coverage: number;
    reviewOverdue: number;
  };
};

const FN_ORDER = ["GV", "ID", "PR", "DE", "RS", "RC", "EV"];
const FN_LABEL: Record<string, string> = {
  GV: "Governance",
  ID: "Identify",
  PR: "Protect",
  DE: "Detect",
  RS: "Respond",
  RC: "Recover",
  EV: "Evolve",
};
const STATUS_TONE: Record<Doc["status"], "ok" | "risk" | "bad" | "idle"> = {
  approved: "ok",
  in_review: "risk",
  needs_update: "bad",
  draft: "idle",
};
const STATUS_LABEL: Record<Doc["status"], string> = {
  approved: "Approved",
  in_review: "In review",
  needs_update: "Needs update",
  draft: "Draft",
};

export function PolicyRegister({
  initial,
  aiLive,
}: {
  initial: Register;
  aiLive: boolean;
}) {
  const [reg, setReg] = useState<Register>(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const uploadKey = useRef<string | null>(null);

  async function reload() {
    const r = await fetch("/api/sebi/policies");
    if (r.ok) setReg(await r.json());
  }

  async function generate(key: string, title: string) {
    setBusy(key);
    try {
      const r = await fetch(`/api/sebi/policies/${key}/generate`, {
        method: "POST",
        credentials: "include",
        headers: csrfHeaders(),
      });
      if (!r.ok) throw new Error();
      const d = await r.json();
      await reload();
      toast.success(
        `${title} ${d.mode === "ai" ? "drafted by AI" : "drafted from template"}`,
      );
    } catch {
      toast.error("Could not generate the document.");
    } finally {
      setBusy(null);
    }
  }

  function pickUpload(key: string) {
    uploadKey.current = key;
    fileInput.current?.click();
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const key = uploadKey.current;
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!key || !file) return;
    setBusy(key);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const r = await fetch(`/api/sebi/policies/${key}/upload`, {
        method: "POST",
        headers: { ...csrfHeaders() },
        body: fd,
      });
      if (!r.ok) {
        const d = await r.json().catch(() => ({}));
        throw new Error(d.error);
      }
      await reload();
      toast.success("Document uploaded");
    } catch (err) {
      toast.error(
        err instanceof Error && err.message ? err.message : "Upload failed",
      );
    } finally {
      setBusy(null);
    }
  }

  async function setStatus(key: string, status: Doc["status"]) {
    const r = await fetch(`/api/sebi/policies/${key}`, {
      method: "PATCH",
      headers: { ...csrfHeaders(), "content-type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (r.ok) {
      await reload();
      toast.success("Status updated");
    } else toast.error("Could not update status");
  }

  async function setOwner(key: string, current: string | null) {
    const name = window.prompt(
      "Accountable owner for this policy:",
      current ?? "",
    );
    if (name === null) return;
    const r = await fetch(`/api/sebi/policies/${key}`, {
      method: "PATCH",
      headers: { ...csrfHeaders(), "content-type": "application/json" },
      body: JSON.stringify({ ownerName: name.trim() || null }),
    });
    if (r.ok) {
      await reload();
      toast.success("Owner updated");
    } else toast.error("Could not update owner");
  }

  async function del(key: string, title: string) {
    if (!window.confirm(`Remove "${title}" from the register?`)) return;
    setBusy(key);
    try {
      const r = await fetch(`/api/sebi/policies/${key}`, {
        method: "DELETE",
        headers: { ...csrfHeaders() },
      });
      if (!r.ok) throw new Error();
      await reload();
      toast.success("Removed");
    } catch {
      toast.error("Could not remove");
    } finally {
      setBusy(null);
    }
  }

  const groups = FN_ORDER.map((fn) => ({
    fn,
    rows: reg.items.filter((i) => i.entry.fn === fn),
  })).filter((g) => g.rows.length > 0);

  const s = reg.summary;

  return (
    <div className="mt-6">
      <input
        ref={fileInput}
        type="file"
        accept=".pdf,.doc,.docx,.txt,.md"
        className="hidden"
        onChange={onFile}
      />

      {/* Coverage summary */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Coverage" value={`${s.coverage}%`} />
        <Stat label="In place" value={`${s.inPlace} / ${s.total}`} />
        <Stat label="Approved" value={String(s.approved)} />
        <Stat
          label="Review overdue"
          value={String(s.reviewOverdue)}
          tone={s.reviewOverdue ? "bad" : "idle"}
        />
      </div>

      {!aiLive && (
        <p className="text-muted-foreground mt-4 text-xs">
          AI is not configured — generated documents use a grounded structural
          template you can refine. Set an API key to tailor them to your
          organisation.
        </p>
      )}

      {groups.map((g) => (
        <section key={g.fn} className="mt-8">
          <h2 className="text-text-tertiary mb-2 text-xs font-bold tracking-[0.08em] uppercase">
            {FN_LABEL[g.fn] ?? g.fn}
          </h2>
          <Card padded={false}>
            <ul className="divide-border divide-y">
              {g.rows.map((row) => (
                <PolicyRow
                  key={row.entry.key}
                  row={row}
                  busy={busy === row.entry.key}
                  onGenerate={() => generate(row.entry.key, row.entry.title)}
                  onUpload={() => pickUpload(row.entry.key)}
                  onStatus={(st) => setStatus(row.entry.key, st)}
                  onOwner={() =>
                    setOwner(row.entry.key, row.doc?.ownerName ?? null)
                  }
                  onDelete={() => del(row.entry.key, row.entry.title)}
                />
              ))}
            </ul>
          </Card>
        </section>
      ))}
    </div>
  );
}

function Stat({
  label,
  value,
  tone = "idle",
}: {
  label: string;
  value: string;
  tone?: "ok" | "bad" | "idle";
}) {
  return (
    <Card className="py-3">
      <p className="text-text-tertiary text-xs font-medium">{label}</p>
      <p
        className={cn(
          "mt-1 text-2xl font-extrabold tracking-tight",
          tone === "bad" && "text-danger",
          tone === "ok" && "text-success",
        )}
      >
        {value}
      </p>
    </Card>
  );
}

function PolicyRow({
  row,
  busy,
  onGenerate,
  onUpload,
  onStatus,
  onOwner,
  onDelete,
}: {
  row: Row;
  busy: boolean;
  onGenerate: () => void;
  onUpload: () => void;
  onStatus: (s: Doc["status"]) => void;
  onOwner: () => void;
  onDelete: () => void;
}) {
  const { entry, doc } = row;
  const viewHref = `/api/sebi/policies/${entry.key}`;
  return (
    <li className="flex flex-col gap-3 px-4 py-3.5 lg:flex-row lg:items-start lg:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-semibold">{entry.title}</p>
          {doc ? (
            <StatusChip tone={STATUS_TONE[doc.status]}>
              {STATUS_LABEL[doc.status]}
            </StatusChip>
          ) : (
            <StatusChip tone="idle">Not started</StatusChip>
          )}
          {doc?.overdue && <StatusChip tone="bad">Review overdue</StatusChip>}
        </div>
        <p className="text-muted-foreground mt-1 text-xs">{entry.purpose}</p>
        <div className="text-text-tertiary mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
          <span className="font-medium">{entry.mandatedBy.join(" · ")}</span>
          {doc && (
            <span>
              {doc.source === "uploaded"
                ? `Uploaded · ${doc.fileName ?? "file"}`
                : `${doc.generatedMode === "ai" ? "AI-drafted" : "Template draft"} · v${doc.version}`}
            </span>
          )}
          {doc?.ownerName && <span>Owner: {doc.ownerName}</span>}
          {doc && <span>Updated {doc.updatedAt}</span>}
          {doc?.reviewDueAt && <span>Review due {doc.reviewDueAt}</span>}
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-1.5">
        {doc ? (
          <>
            <a href={viewHref} target="_blank" rel="noopener noreferrer">
              <Button variant="secondary" size="sm">
                <Eye className="h-4 w-4" />
                View
              </Button>
            </a>
            {doc.source === "generated" && (
              <a href={`${viewHref}?format=docx`}>
                <Button variant="ghost" size="sm" title="Download DOCX">
                  <FileDown className="h-4 w-4" />
                </Button>
              </a>
            )}
            <select
              value={doc.status}
              onChange={(e) => onStatus(e.target.value as Doc["status"])}
              className="border-border bg-card h-8 rounded-md border px-2 text-xs"
              aria-label="Status"
            >
              <option value="draft">Draft</option>
              <option value="in_review">In review</option>
              <option value="approved">Approved</option>
              <option value="needs_update">Needs update</option>
            </select>
            <Button
              variant="ghost"
              size="sm"
              onClick={onOwner}
              title="Set owner"
            >
              <UserCog className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={onGenerate}
              title="Regenerate with AI"
            >
              <RefreshCw className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={onUpload}
              title="Replace by upload"
            >
              <Upload className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={onDelete}
              className="text-muted-foreground hover:text-danger"
              title="Remove"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </>
        ) : (
          <>
            <Button size="sm" disabled={busy} onClick={onGenerate}>
              <Sparkles className="h-4 w-4" />
              {busy ? "Drafting…" : "Generate"}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={busy}
              onClick={onUpload}
            >
              <Upload className="h-4 w-4" />
              Upload
            </Button>
            <FileText className="text-text-tertiary ml-1 h-4 w-4" aria-hidden />
          </>
        )}
      </div>
    </li>
  );
}
