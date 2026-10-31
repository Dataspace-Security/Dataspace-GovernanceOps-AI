"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { FileText, Upload, Plus } from "lucide-react";
import { Button, StatusChip } from "@/components/ui";
import { Drawer } from "@/components/Drawer";
import { MasterDetail } from "@/components/MasterDetail";
import {
  VAPT_SCOPE_TYPES,
  VAPT_SCOPE_LABEL,
  VAPT_STATUS_ORDER,
  VAPT_STATUS_LABEL,
  VAPT_SEVERITIES,
  vaptTimeline,
  totalCount,
  closurePct,
  type VaptStatus,
  type VaptScopeType,
  type SeverityCounts,
  type DeadlineState,
} from "@/lib/sebi/vapt";
import { csrfHeaders } from "@/lib/csrf";

export type VaptRow = {
  id: string;
  title: string;
  auditorName: string | null;
  periodOfAudit: string | null;
  scopeTypes: string[];
  status: VaptStatus;
  completedAt: string | null;
  reportSubmittedAt: string | null;
  itCommitteeApprovedAt: string | null;
  revalidatedAt: string | null;
  identified: SeverityCounts;
  open: SeverityCounts;
  notes: string | null;
  reportFileName: string | null;
  reportUploadedAt: string | null;
};

const DEADLINE_TONE: Record<DeadlineState, "ok" | "risk" | "bad" | "idle"> = {
  done: "ok",
  on_track: "idle",
  due_soon: "risk",
  overdue: "bad",
};
const DEADLINE_LABEL: Record<DeadlineState, string> = {
  done: "Done",
  on_track: "On track",
  due_soon: "Due soon",
  overdue: "Overdue",
};

function dateInput(iso: string | null): string {
  return iso ? new Date(iso).toISOString().slice(0, 10) : "";
}

/**
 * VAPT register as a master–detail explorer (mirrors the ISO Risk register):
 * a searchable list of engagements on the left, the selected engagement's live
 * view/edit panel on the right. The create form lives in a right-side Drawer.
 */
export function VaptRegister({ rows }: { rows: VaptRow[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [auditor, setAuditor] = useState("");
  const [period, setPeriod] = useState("");
  const [scopes, setScopes] = useState<Set<VaptScopeType>>(new Set());
  const [busy, setBusy] = useState(false);

  function toggleScope(s: VaptScopeType) {
    setScopes((prev) => {
      const next = new Set(prev);
      if (next.has(s)) next.delete(s);
      else next.add(s);
      return next;
    });
  }

  async function create() {
    if (!title.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/sebi/vapt", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          title: title.trim(),
          auditorName: auditor.trim() || undefined,
          periodOfAudit: period.trim() || undefined,
          scopeTypes: [...scopes],
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Failed");
      toast.success("VAPT engagement added");
      setTitle("");
      setAuditor("");
      setPeriod("");
      setScopes(new Set());
      setOpen(false);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  const inputCls =
    "border-border focus:ring-primary/30 rounded-md border px-2 py-1.5 text-sm focus:ring-2 focus:outline-none";

  return (
    <div className="mt-6">
      <div className="mb-3 flex justify-end">
        <Button size="sm" onClick={() => setOpen(true)}>
          <Plus className="mr-1 h-4 w-4" /> New VAPT engagement
        </Button>
      </div>

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        ariaLabel="New VAPT engagement"
        title="New VAPT engagement"
        subtitle="Annexure-A — track an engagement's statutory timeline and closure"
        footer={
          <>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setOpen(false)}
              disabled={busy}
            >
              Cancel
            </Button>
            <Button size="sm" onClick={create} disabled={busy || !title.trim()}>
              {busy ? "…" : "Add engagement"}
            </Button>
          </>
        }
      >
        <div className="grid gap-3">
          <label className="flex flex-col gap-1 text-xs font-medium">
            Title
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="FY2026-27 H1 VAPT"
              className={inputCls}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium">
            CERT-In empanelled auditor
            <input
              value={auditor}
              onChange={(e) => setAuditor(e.target.value)}
              placeholder="Auditing organisation"
              className={inputCls}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium">
            Period of audit
            <input
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              placeholder="Apr–Sep 2026"
              className={inputCls}
            />
          </label>
        </div>
        <p className="text-text-tertiary mt-4 mb-2 text-xs font-semibold tracking-wide uppercase">
          Scope (Annexure-A §3)
        </p>
        <div className="flex flex-wrap gap-2">
          {VAPT_SCOPE_TYPES.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => toggleScope(s)}
              className={`rounded-full border px-3 py-1 text-xs ${
                scopes.has(s)
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border text-muted-foreground"
              }`}
            >
              {VAPT_SCOPE_LABEL[s]}
            </button>
          ))}
        </div>
      </Drawer>

      {rows.length === 0 ? (
        <p className="text-muted-foreground mt-4 text-sm">
          No VAPT engagements yet. Add one to start tracking its statutory
          timeline and vulnerability closure.
        </p>
      ) : (
        <MasterDetail
          items={rows}
          getId={(r) => r.id}
          search={(r, q) =>
            `${r.title} ${r.auditorName ?? ""} ${r.periodOfAudit ?? ""}`
              .toLowerCase()
              .includes(q)
          }
          searchPlaceholder="Search engagements"
          renderRow={(r, active) => {
            const t = vaptTimeline(
              {
                completedAt: r.completedAt ? new Date(r.completedAt) : null,
                reportSubmittedAt: r.reportSubmittedAt
                  ? new Date(r.reportSubmittedAt)
                  : null,
                revalidatedAt: r.revalidatedAt
                  ? new Date(r.revalidatedAt)
                  : null,
                open: r.open,
              },
              new Date(),
            );
            const states = [t.reportState, t.closureState, t.revalidationState];
            const dot = states.includes("overdue")
              ? "bg-danger"
              : states.includes("due_soon")
                ? "bg-warning"
                : r.status === "closed"
                  ? "bg-success"
                  : "bg-text-tertiary";
            return (
              <span className="flex items-start gap-2">
                <span
                  className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${dot}`}
                  aria-hidden
                />
                <span className="min-w-0 flex-1">
                  <span
                    className={
                      active
                        ? "text-accent-foreground block truncate text-[13px] font-medium"
                        : "block truncate text-[13px] font-medium"
                    }
                  >
                    {r.title}
                  </span>
                  <span className="text-muted-foreground block truncate text-xs">
                    {r.auditorName ?? "Auditor TBD"}
                    {r.periodOfAudit ? ` · ${r.periodOfAudit}` : ""}
                  </span>
                </span>
              </span>
            );
          }}
          renderDetail={(r) => (
            <VaptDetail row={r} onChanged={() => router.refresh()} />
          )}
        />
      )}
    </div>
  );
}

/**
 * Right-pane detail for the selected engagement. MasterDetail re-mounts this by
 * row id, so the view/edit mode resets when the selection changes.
 */
function VaptDetail({
  row: r,
  onChanged,
}: {
  row: VaptRow;
  onChanged: () => void;
}) {
  const [mode, setMode] = useState<"view" | "edit">("view");
  return (
    <div className="p-6">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate text-xl font-bold tracking-tight">
              {r.title}
            </h2>
            <StatusChip tone={r.status === "closed" ? "ok" : "idle"}>
              {VAPT_STATUS_LABEL[r.status]}
            </StatusChip>
          </div>
          <p className="text-text-tertiary mt-0.5 truncate text-xs">
            {r.auditorName ?? "Auditor TBD"}
            {r.periodOfAudit ? ` · ${r.periodOfAudit}` : ""}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <a
            href={`/api/sebi/declaration?type=vapt&id=${r.id}`}
            className="text-text-tertiary text-xs font-medium hover:underline"
          >
            Declaration
          </a>
          <button
            type="button"
            onClick={() => setMode(mode === "edit" ? "view" : "edit")}
            className={
              mode === "edit"
                ? "text-text-tertiary text-xs font-medium hover:underline"
                : "text-primary text-xs font-medium hover:underline"
            }
          >
            {mode === "edit" ? "View" : "Edit"}
          </button>
        </div>
      </div>
      {mode === "view" ? (
        <VaptView row={r} onEdit={() => setMode("edit")} />
      ) : (
        <VaptEditor row={r} onChanged={onChanged} />
      )}
    </div>
  );
}

/** Read-only detail view (S43) — the default detail pane. */
function VaptView({ row: r, onEdit }: { row: VaptRow; onEdit: () => void }) {
  const d = (iso: string | null) =>
    iso ? new Date(iso).toLocaleDateString() : "—";
  const reportHref = `/api/sebi/vapt/${r.id}/report`;
  const isPdf = !!r.reportFileName && /\.pdf$/i.test(r.reportFileName);
  return (
    <div>
      <div className="grid gap-4 text-sm sm:grid-cols-1 xl:grid-cols-2">
        <ViewField label="Status" value={VAPT_STATUS_LABEL[r.status]} />
        <ViewField label="VAPT completed" value={d(r.completedAt)} />
        <ViewField label="Report submitted" value={d(r.reportSubmittedAt)} />
        <ViewField
          label="IT Committee approved"
          value={d(r.itCommitteeApprovedAt)}
        />
        <ViewField label="Revalidated" value={d(r.revalidatedAt)} />
      </div>

      {/* VAPT report — inline PDF preview when available (S43). */}
      <div className="mt-4">
        <p className="text-text-tertiary mb-1 text-xs">VAPT report</p>
        {r.reportFileName ? (
          <>
            <a
              href={reportHref}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary inline-flex items-center gap-1 font-medium hover:underline"
            >
              <FileText className="h-3.5 w-3.5" /> {r.reportFileName}
            </a>
            {isPdf ? (
              <iframe
                src={reportHref}
                title={`${r.reportFileName} preview`}
                className="border-border mt-2 h-96 w-full rounded-md border"
              />
            ) : (
              <p className="text-text-tertiary mt-1 text-xs">
                Preview isn&apos;t available for this file type — open it to
                view.
              </p>
            )}
          </>
        ) : (
          <p className="text-muted-foreground">Not uploaded</p>
        )}
      </div>

      <p className="text-text-tertiary mt-4 mb-2 text-xs font-semibold tracking-wide uppercase">
        Vulnerabilities by severity (identified / open)
      </p>
      <div className="flex flex-wrap gap-2">
        {VAPT_SEVERITIES.map((sev) => (
          <span
            key={sev}
            className="border-border rounded-md border px-2.5 py-1 text-xs"
          >
            <span className="capitalize">{sev}</span>{" "}
            <span className="font-semibold tabular-nums">
              {r.identified[sev]}
            </span>
            <span className="text-text-tertiary"> / </span>
            <span className="font-semibold tabular-nums">{r.open[sev]}</span>
          </span>
        ))}
      </div>

      {/* Findings + Table-19 deadline chips */}
      <p className="text-text-tertiary mt-4 mb-2 text-xs font-semibold tracking-wide uppercase">
        Closure &amp; statutory deadlines
      </p>
      <VaptDeadlines row={r} />

      {r.notes && (
        <div className="mt-4">
          <p className="text-text-tertiary text-xs">Notes</p>
          <p className="mt-0.5 whitespace-pre-wrap">{r.notes}</p>
        </div>
      )}

      <div className="mt-4">
        <Button onClick={onEdit} variant="secondary">
          Edit details
        </Button>
      </div>
    </div>
  );
}

/** Closure summary + Table-19 deadline chips (report / closure / revalidation). */
function VaptDeadlines({ row: r }: { row: VaptRow }) {
  const t = vaptTimeline(
    {
      completedAt: r.completedAt ? new Date(r.completedAt) : null,
      reportSubmittedAt: r.reportSubmittedAt
        ? new Date(r.reportSubmittedAt)
        : null,
      revalidatedAt: r.revalidatedAt ? new Date(r.revalidatedAt) : null,
      open: r.open,
    },
    new Date(),
  );
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-text-tertiary text-xs">
        {totalCount(r.identified)} identified · {totalCount(r.open)} open ·{" "}
        {closurePct(r.identified, r.open)}% closed
      </span>
      <StatusChip tone={DEADLINE_TONE[t.reportState]}>
        Report {DEADLINE_LABEL[t.reportState]}
        {t.reportDueAt ? ` (${t.reportDueAt.toLocaleDateString()})` : ""}
      </StatusChip>
      <StatusChip tone={DEADLINE_TONE[t.closureState]}>
        Closure {DEADLINE_LABEL[t.closureState]}
        {t.closureDueAt ? ` (${t.closureDueAt.toLocaleDateString()})` : ""}
      </StatusChip>
      <StatusChip tone={DEADLINE_TONE[t.revalidationState]}>
        Revalidation {DEADLINE_LABEL[t.revalidationState]}
        {t.revalidationDueAt
          ? ` (${t.revalidationDueAt.toLocaleDateString()})`
          : ""}
      </StatusChip>
    </div>
  );
}

function ViewField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-text-tertiary text-xs">{label}</p>
      <p className="mt-0.5 font-medium">{value}</p>
    </div>
  );
}

function VaptEditor({
  row: r,
  onChanged,
}: {
  row: VaptRow;
  onChanged: () => void;
}) {
  const [status, setStatus] = useState<VaptStatus>(r.status);
  const [completed, setCompleted] = useState(dateInput(r.completedAt));
  const [reported, setReported] = useState(dateInput(r.reportSubmittedAt));
  const [approved, setApproved] = useState(dateInput(r.itCommitteeApprovedAt));
  const [revalidated, setRevalidated] = useState(dateInput(r.revalidatedAt));
  const [identified, setIdentified] = useState<SeverityCounts>(r.identified);
  const [open, setOpen] = useState<SeverityCounts>(r.open);
  const [notes, setNotes] = useState(r.notes ?? "");
  const [busy, setBusy] = useState(false);
  const [reportName, setReportName] = useState(r.reportFileName);
  const [uploading, setUploading] = useState(false);

  async function uploadReport(file: File) {
    setUploading(true);
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch(`/api/sebi/vapt/${r.id}/report`, {
        method: "POST",
        headers: { ...csrfHeaders() },
        body,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Upload failed");
      setReportName(data.fileName ?? file.name);
      toast.success("Report uploaded");
      onChanged();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function removeReport() {
    if (!confirm("Remove the uploaded VAPT report?")) return;
    setUploading(true);
    try {
      const res = await fetch(`/api/sebi/vapt/${r.id}/report`, {
        method: "DELETE",
        headers: { ...csrfHeaders() },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Failed");
      setReportName(null);
      toast.success("Report removed");
      onChanged();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setUploading(false);
    }
  }

  function num(v: string): number {
    const n = parseInt(v, 10);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  }
  function toIso(d: string): string | null {
    return d ? new Date(d + "T00:00:00.000Z").toISOString() : null;
  }

  async function save() {
    setBusy(true);
    try {
      const res = await fetch(`/api/sebi/vapt/${r.id}`, {
        method: "PATCH",
        headers: { ...csrfHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          completedAt: toIso(completed),
          reportSubmittedAt: toIso(reported),
          itCommitteeApprovedAt: toIso(approved),
          revalidatedAt: toIso(revalidated),
          identifiedCritical: identified.critical,
          identifiedHigh: identified.high,
          identifiedMedium: identified.medium,
          identifiedLow: identified.low,
          openCritical: open.critical,
          openHigh: open.high,
          openMedium: open.medium,
          openLow: open.low,
          notes: notes.trim() || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Failed");
      toast.success("Saved");
      onChanged();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!confirm("Delete this VAPT engagement?")) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/sebi/vapt/${r.id}`, {
        method: "DELETE",
        headers: { ...csrfHeaders() },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Failed");
      toast.success("Deleted");
      onChanged();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  const dateCls =
    "border-border focus:ring-primary/30 rounded-md border px-2 py-1.5 text-sm focus:ring-2 focus:outline-none";

  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-1 xl:grid-cols-2">
        <label className="flex flex-col gap-1 text-xs font-medium">
          Status
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as VaptStatus)}
            className={dateCls}
          >
            {VAPT_STATUS_ORDER.map((s) => (
              <option key={s} value={s}>
                {VAPT_STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          VAPT completed
          <input
            type="date"
            value={completed}
            onChange={(e) => setCompleted(e.target.value)}
            className={dateCls}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          Report submitted
          <input
            type="date"
            value={reported}
            onChange={(e) => setReported(e.target.value)}
            className={dateCls}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          IT Committee approved
          <input
            type="date"
            value={approved}
            onChange={(e) => setApproved(e.target.value)}
            className={dateCls}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          Revalidated
          <input
            type="date"
            value={revalidated}
            onChange={(e) => setRevalidated(e.target.value)}
            className={dateCls}
          />
        </label>
      </div>

      <p className="text-text-tertiary mt-4 mb-2 text-xs font-semibold tracking-wide uppercase">
        VAPT report (Annexure-A)
      </p>
      {reportName ? (
        <div className="border-border bg-surface-muted rounded-card flex flex-wrap items-center gap-3 border p-3 text-sm">
          <FileText className="text-muted-foreground h-4 w-4 shrink-0" />
          <span className="min-w-0 flex-1 truncate font-medium">
            {reportName}
          </span>
          <a
            href={`/api/sebi/vapt/${r.id}/report`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary text-xs font-semibold hover:underline"
          >
            View
          </a>
          <label className="text-primary cursor-pointer text-xs font-semibold hover:underline">
            Replace
            <input
              type="file"
              className="hidden"
              accept=".pdf,.doc,.docx,.xls,.xlsx,.zip,.png,.jpg,.jpeg"
              disabled={uploading}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) uploadReport(f);
                e.target.value = "";
              }}
            />
          </label>
          <button
            type="button"
            onClick={removeReport}
            disabled={uploading}
            className="text-danger text-xs font-semibold hover:underline disabled:opacity-50"
          >
            Remove
          </button>
        </div>
      ) : (
        <label className="border-border text-muted-foreground hover:bg-surface-muted inline-flex cursor-pointer items-center gap-2 rounded-md border border-dashed px-3 py-2 text-sm">
          <Upload className="h-4 w-4" />
          {uploading ? "Uploading…" : "Upload report (PDF / DOCX, max 10 MB)"}
          <input
            type="file"
            className="hidden"
            accept=".pdf,.doc,.docx,.xls,.xlsx,.zip,.png,.jpg,.jpeg"
            disabled={uploading}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) uploadReport(f);
              e.target.value = "";
            }}
          />
        </label>
      )}

      <p className="text-text-tertiary mt-4 mb-2 text-xs font-semibold tracking-wide uppercase">
        Vulnerabilities by severity (identified / open)
      </p>
      <div className="grid grid-cols-2 gap-3">
        {VAPT_SEVERITIES.map((sev) => (
          <div key={sev} className="flex flex-col gap-1">
            <span className="text-xs font-medium capitalize">{sev}</span>
            <div className="flex items-center gap-1">
              <input
                type="number"
                min={0}
                value={identified[sev]}
                onChange={(e) =>
                  setIdentified({ ...identified, [sev]: num(e.target.value) })
                }
                className={`${dateCls} w-full min-w-0`}
                aria-label={`${sev} identified`}
              />
              <span className="text-text-tertiary shrink-0">/</span>
              <input
                type="number"
                min={0}
                value={open[sev]}
                onChange={(e) =>
                  setOpen({ ...open, [sev]: num(e.target.value) })
                }
                className={`${dateCls} w-full min-w-0`}
                aria-label={`${sev} open`}
              />
            </div>
          </div>
        ))}
      </div>

      <label className="mt-4 flex flex-col gap-1 text-xs font-medium">
        Notes
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={2}
          className={dateCls}
        />
      </label>

      <div className="mt-4 flex items-center gap-2">
        <Button onClick={save} disabled={busy}>
          {busy ? "…" : "Save"}
        </Button>
        <Button onClick={remove} disabled={busy} variant="ghost">
          Delete
        </Button>
      </div>
    </div>
  );
}
