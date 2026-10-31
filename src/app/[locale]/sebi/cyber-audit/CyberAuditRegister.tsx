"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Button, Card, StatusChip } from "@/components/ui";
import {
  CYBER_AUDIT_STATUS_ORDER,
  CYBER_AUDIT_STATUS_LABEL,
  cyberAuditTimeline,
  criticalCoveragePct,
  totalCount,
  closurePct,
  type CyberAuditStatus,
  type SeverityCounts,
  type DeadlineState,
} from "@/lib/sebi/cyber-audit";
import { VAPT_SEVERITIES } from "@/lib/sebi/vapt";
import { csrfHeaders } from "@/lib/csrf";

export type CyberAuditRow = {
  id: string;
  title: string;
  auditorName: string | null;
  periodOfAudit: string | null;
  status: CyberAuditStatus;
  criticalSystemsCovered: number;
  criticalSystemsTotal: number;
  nonCriticalSampled: number;
  nonCriticalTotal: number;
  completedAt: string | null;
  reportSubmittedAt: string | null;
  itCommitteeApprovedAt: string | null;
  followOnAuditAt: string | null;
  mdCeoDeclaredAt: string | null;
  identified: SeverityCounts;
  open: SeverityCounts;
  notes: string | null;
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

export function CyberAuditRegister({ rows }: { rows: CyberAuditRow[] }) {
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState("");
  const [auditor, setAuditor] = useState("");
  const [period, setPeriod] = useState("");
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  async function create() {
    if (!title.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/sebi/cyber-audit", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          title: title.trim(),
          auditorName: auditor.trim() || undefined,
          periodOfAudit: period.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Failed");
      toast.success("Cyber audit added");
      setTitle("");
      setAuditor("");
      setPeriod("");
      setCreating(false);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-6">
      <div className="mb-4 flex justify-end">
        <Button onClick={() => setCreating((c) => !c)} variant="secondary">
          {creating ? "Cancel" : "New cyber audit"}
        </Button>
      </div>

      {creating && (
        <Card className="mb-6">
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="flex flex-col gap-1 text-xs font-medium">
              Title
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="FY2026-27 H1 Cyber Audit"
                className="border-border focus:ring-primary/30 rounded-md border px-2 py-1.5 text-sm focus:ring-2 focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium">
              CERT-In empanelled auditor
              <input
                value={auditor}
                onChange={(e) => setAuditor(e.target.value)}
                placeholder="Auditing organisation"
                className="border-border focus:ring-primary/30 rounded-md border px-2 py-1.5 text-sm focus:ring-2 focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium">
              Period of audit
              <input
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
                placeholder="Apr–Sep 2026"
                className="border-border focus:ring-primary/30 rounded-md border px-2 py-1.5 text-sm focus:ring-2 focus:outline-none"
              />
            </label>
          </div>
          <div className="mt-4">
            <Button onClick={create} disabled={busy || !title.trim()}>
              {busy ? "…" : "Add cyber audit"}
            </Button>
          </div>
        </Card>
      )}

      {rows.length === 0 ? (
        <p className="text-muted-foreground mt-4 text-sm">
          No cyber audits yet. Add one to track its statutory timeline, coverage
          and observation closure.
        </p>
      ) : (
        <div className="flex flex-col gap-4">
          {rows.map((r) => (
            <CyberAuditCard
              key={r.id}
              row={r}
              expanded={open === r.id}
              onToggle={() => setOpen(open === r.id ? null : r.id)}
              onChanged={() => router.refresh()}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function CyberAuditCard({
  row: r,
  expanded,
  onToggle,
  onChanged,
}: {
  row: CyberAuditRow;
  expanded: boolean;
  onToggle: () => void;
  onChanged: () => void;
}) {
  const now = new Date();
  const t = cyberAuditTimeline(
    {
      completedAt: r.completedAt ? new Date(r.completedAt) : null,
      reportSubmittedAt: r.reportSubmittedAt
        ? new Date(r.reportSubmittedAt)
        : null,
      followOnAuditAt: r.followOnAuditAt ? new Date(r.followOnAuditAt) : null,
      open: r.open,
    },
    now,
  );
  const coverage = criticalCoveragePct(
    r.criticalSystemsCovered,
    r.criticalSystemsTotal,
  );

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <p className="font-semibold">{r.title}</p>
            <StatusChip tone={r.status === "closed" ? "ok" : "idle"}>
              {CYBER_AUDIT_STATUS_LABEL[r.status]}
            </StatusChip>
            {r.mdCeoDeclaredAt && (
              <StatusChip tone="ok">MD/CEO declared</StatusChip>
            )}
          </div>
          <p className="text-text-tertiary mt-0.5 text-xs">
            {r.auditorName ?? "Auditor TBD"}
            {r.periodOfAudit ? ` · ${r.periodOfAudit}` : ""}
          </p>
          <p className="text-text-tertiary mt-1 text-[11px]">
            Critical coverage {coverage}% ({r.criticalSystemsCovered}/
            {r.criticalSystemsTotal}) · Non-critical sampled{" "}
            {r.nonCriticalSampled}
            {r.nonCriticalTotal ? `/${r.nonCriticalTotal}` : ""}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <a
            href={`/api/sebi/declaration?type=cyber_audit&id=${r.id}`}
            className="text-text-tertiary text-xs font-medium hover:underline"
          >
            Declaration
          </a>
          <button
            type="button"
            onClick={onToggle}
            className="text-primary text-xs font-medium hover:underline"
          >
            {expanded ? "Close" : "Edit"}
          </button>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="text-text-tertiary text-xs">
          {totalCount(r.identified)} observations · {totalCount(r.open)} open ·{" "}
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
        <StatusChip tone={DEADLINE_TONE[t.followOnState]}>
          Follow-on {DEADLINE_LABEL[t.followOnState]}
          {t.followOnDueAt ? ` (${t.followOnDueAt.toLocaleDateString()})` : ""}
        </StatusChip>
      </div>

      {expanded && <CyberAuditEditor row={r} onChanged={onChanged} />}
    </Card>
  );
}

function CyberAuditEditor({
  row: r,
  onChanged,
}: {
  row: CyberAuditRow;
  onChanged: () => void;
}) {
  const [status, setStatus] = useState<CyberAuditStatus>(r.status);
  const [completed, setCompleted] = useState(dateInput(r.completedAt));
  const [reported, setReported] = useState(dateInput(r.reportSubmittedAt));
  const [approved, setApproved] = useState(dateInput(r.itCommitteeApprovedAt));
  const [followOn, setFollowOn] = useState(dateInput(r.followOnAuditAt));
  const [mdCeo, setMdCeo] = useState(dateInput(r.mdCeoDeclaredAt));
  const [critCov, setCritCov] = useState(r.criticalSystemsCovered);
  const [critTotal, setCritTotal] = useState(r.criticalSystemsTotal);
  const [nonCritSampled, setNonCritSampled] = useState(r.nonCriticalSampled);
  const [nonCritTotal, setNonCritTotal] = useState(r.nonCriticalTotal);
  const [identified, setIdentified] = useState<SeverityCounts>(r.identified);
  const [open, setOpen] = useState<SeverityCounts>(r.open);
  const [notes, setNotes] = useState(r.notes ?? "");
  const [busy, setBusy] = useState(false);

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
      const res = await fetch(`/api/sebi/cyber-audit/${r.id}`, {
        method: "PATCH",
        headers: { ...csrfHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          completedAt: toIso(completed),
          reportSubmittedAt: toIso(reported),
          itCommitteeApprovedAt: toIso(approved),
          followOnAuditAt: toIso(followOn),
          mdCeoDeclaredAt: toIso(mdCeo),
          criticalSystemsCovered: critCov,
          criticalSystemsTotal: critTotal,
          nonCriticalSampled: nonCritSampled,
          nonCriticalTotal: nonCritTotal,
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
    if (!confirm("Delete this cyber audit?")) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/sebi/cyber-audit/${r.id}`, {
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

  const cls =
    "border-border focus:ring-primary/30 rounded-md border px-2 py-1.5 text-sm focus:ring-2 focus:outline-none";

  return (
    <div className="border-border/60 mt-4 border-t pt-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label className="flex flex-col gap-1 text-xs font-medium">
          Status
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as CyberAuditStatus)}
            className={cls}
          >
            {CYBER_AUDIT_STATUS_ORDER.map((s) => (
              <option key={s} value={s}>
                {CYBER_AUDIT_STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          Audit completed
          <input
            type="date"
            value={completed}
            onChange={(e) => setCompleted(e.target.value)}
            className={cls}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          Report submitted
          <input
            type="date"
            value={reported}
            onChange={(e) => setReported(e.target.value)}
            className={cls}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          IT Committee approved
          <input
            type="date"
            value={approved}
            onChange={(e) => setApproved(e.target.value)}
            className={cls}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          Follow-on audit
          <input
            type="date"
            value={followOn}
            onChange={(e) => setFollowOn(e.target.value)}
            className={cls}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          MD/CEO declaration
          <input
            type="date"
            value={mdCeo}
            onChange={(e) => setMdCeo(e.target.value)}
            className={cls}
          />
        </label>
      </div>

      <p className="text-text-tertiary mt-4 mb-2 text-xs font-semibold tracking-wide uppercase">
        Coverage (critical covered / total · non-critical sampled / total)
      </p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <input
          type="number"
          min={0}
          value={critCov}
          onChange={(e) => setCritCov(num(e.target.value))}
          className={cls}
          aria-label="critical covered"
        />
        <input
          type="number"
          min={0}
          value={critTotal}
          onChange={(e) => setCritTotal(num(e.target.value))}
          className={cls}
          aria-label="critical total"
        />
        <input
          type="number"
          min={0}
          value={nonCritSampled}
          onChange={(e) => setNonCritSampled(num(e.target.value))}
          className={cls}
          aria-label="non-critical sampled"
        />
        <input
          type="number"
          min={0}
          value={nonCritTotal}
          onChange={(e) => setNonCritTotal(num(e.target.value))}
          className={cls}
          aria-label="non-critical total"
        />
      </div>

      <p className="text-text-tertiary mt-4 mb-2 text-xs font-semibold tracking-wide uppercase">
        Observations by criticality (identified / open)
      </p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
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
                className={`${cls} w-16`}
                aria-label={`${sev} identified`}
              />
              <span className="text-text-tertiary">/</span>
              <input
                type="number"
                min={0}
                value={open[sev]}
                onChange={(e) =>
                  setOpen({ ...open, [sev]: num(e.target.value) })
                }
                className={`${cls} w-16`}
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
          className={cls}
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
