"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Plus, Check } from "lucide-react";
import { Card, Button, StatusChip } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { csrfHeaders } from "@/lib/csrf";
import type {
  SdfSummary,
  DataAuditRow,
  SdfCadenceStatus,
  SdfCadenceInfo,
} from "@/lib/governance/sdf-queries";
import type { DataAuditStatus } from "@/lib/governance/sdf";

const cls =
  "border-border focus:ring-primary/30 w-full rounded-md border px-2 py-1.5 text-sm focus:ring-2 focus:outline-none";

const AUDIT_STATUS: { value: DataAuditStatus; label: string }[] = [
  { value: "planned", label: "Planned" },
  { value: "in_progress", label: "In progress" },
  { value: "completed", label: "Completed" },
];

export function SdfConsole({
  summary,
  audits,
  cadence,
}: {
  summary: SdfSummary;
  audits: DataAuditRow[];
  cadence: SdfCadenceStatus;
}) {
  return (
    <div className="mt-6 flex flex-col gap-4">
      <CadenceBanner cadence={cadence} />
      <ObligationsCard summary={summary} />
      <ConfigCard summary={summary} />
      <AuditRegister audits={audits} />
    </div>
  );
}

/**
 * S47-1 — enforcement banner for the two §10(2)(b)(c) periodic obligations.
 * Only shown for classified SDFs that have an overdue / never-done / due-soon
 * periodic DPIA or independent audit.
 */
function CadenceBanner({ cadence }: { cadence: SdfCadenceStatus }) {
  if (!cadence.enforced) return null;
  const items: { label: string; danger: boolean }[] = [];
  const add = (name: string, c: SdfCadenceInfo) => {
    if (c.state === "overdue")
      items.push({
        label: `${name} overdue by ${c.overdueByDays} ${c.overdueByDays === 1 ? "day" : "days"}`,
        danger: true,
      });
    else if (c.state === "never")
      items.push({ label: `${name} never conducted`, danger: true });
    else if (c.state === "due_soon")
      items.push({
        label: `${name} due in ${c.dueInDays} ${c.dueInDays === 1 ? "day" : "days"}`,
        danger: false,
      });
  };
  add("Periodic DPIA", cadence.dpia);
  add("Independent data audit", cadence.audit);
  if (items.length === 0) return null;
  const hasDanger = items.some((i) => i.danger);

  return (
    <Card
      className={
        hasDanger
          ? "border-danger/30 bg-danger/5 border"
          : "border-warning/30 bg-warning/5 border"
      }
    >
      <p className="text-sm font-semibold">
        {hasDanger
          ? "Periodic obligation overdue"
          : "Periodic obligation due soon"}
      </p>
      <p className="text-muted-foreground mt-1 text-sm">
        As a Significant Data Fiduciary, §10(2)(b)(c) require periodic DPIAs and
        independent data audits on the configured cadence.
      </p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {items.map((i) => (
          <li key={i.label}>
            <StatusChip tone={i.danger ? "risk" : "idle"}>{i.label}</StatusChip>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function ObligationsCard({ summary }: { summary: SdfSummary }) {
  const r = summary.readiness;
  const rows: {
    ok: boolean;
    label: string;
    cite: string;
    href?: string;
    meta?: string;
  }[] = [
    {
      ok: r.dpoAppointed,
      label: "Data Protection Officer designated",
      cite: "§10(2)(a)",
      href: "/governance/contacts",
    },
    {
      ok: r.independentAuditor,
      label: "Independent data auditor appointed",
      cite: "§10(2)(b)",
    },
    {
      ok: r.periodicDpiaCurrent,
      label: "Periodic DPIA current",
      cite: "§10(2)(c)",
      href: "/governance/dpia",
      meta: summary.nextDpiaDue
        ? `next due ${summary.nextDpiaDue}`
        : "none on record",
    },
    {
      ok: r.periodicAuditCurrent,
      label: "Periodic data audit current",
      cite: "§10(2)(c)",
      meta: summary.nextAuditDue
        ? `next due ${summary.nextAuditDue}`
        : "none completed",
    },
  ];

  return (
    <Card>
      <div className="flex items-center justify-between gap-2">
        <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
          §10 SDF duties
        </p>
        <StatusChip tone={r.configured ? "ok" : "risk"}>
          {r.configured
            ? "All §10 duties met"
            : `${r.missing.length} to address`}
        </StatusChip>
      </div>
      <ul className="mt-3 space-y-2">
        {rows.map((row) => (
          <li key={row.label} className="flex items-start gap-2 text-sm">
            <span className={row.ok ? "text-success" : "text-danger"}>
              {row.ok ? "✓" : "•"}
            </span>
            <span className="min-w-0">
              {row.href ? (
                <Link href={row.href} className="text-primary hover:underline">
                  {row.label}
                </Link>
              ) : (
                row.label
              )}
              <span className="text-text-tertiary"> · {row.cite}</span>
              {row.meta && (
                <span className="text-text-tertiary block text-xs">
                  {row.meta}
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function ConfigCard({ summary }: { summary: SdfSummary }) {
  const router = useRouter();
  const c = summary.config;
  const [classified, setClassified] = useState(c.classified);
  const [dpiaCadence, setDpiaCadence] = useState(String(c.dpiaCadenceDays));
  const [auditCadence, setAuditCadence] = useState(String(c.auditCadenceDays));
  const [notes, setNotes] = useState(c.notes ?? "");
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    try {
      const res = await fetch("/api/governance/sdf", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          classified,
          dpiaCadenceDays: Number(dpiaCadence) || 365,
          auditCadenceDays: Number(auditCadence) || 365,
          notes,
        }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({})))?.error);
      toast.success("Saved");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <p className="text-muted-foreground mb-3 text-xs font-bold tracking-wide uppercase">
        Classification & cadences
      </p>
      <label className="flex cursor-pointer items-start gap-2 text-sm">
        <input
          type="checkbox"
          checked={classified}
          onChange={(e) => setClassified(e.target.checked)}
          className="mt-0.5 h-4 w-4"
        />
        <span>
          This organisation has been notified as a Significant Data Fiduciary
        </span>
      </label>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="text-sm">
          <span className="text-muted-foreground mb-1 block text-xs">
            DPIA cadence (days)
          </span>
          <input
            type="number"
            value={dpiaCadence}
            onChange={(e) => setDpiaCadence(e.target.value)}
            className={cls}
          />
        </label>
        <label className="text-sm">
          <span className="text-muted-foreground mb-1 block text-xs">
            Data-audit cadence (days)
          </span>
          <input
            type="number"
            value={auditCadence}
            onChange={(e) => setAuditCadence(e.target.value)}
            className={cls}
          />
        </label>
      </div>
      <textarea
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        rows={2}
        placeholder="Notes (basis of classification, DPO/auditor appointment refs, etc.)"
        className={`${cls} mt-3`}
      />
      <div className="mt-4">
        <Button disabled={busy} onClick={save}>
          <Check className="mr-1.5 h-4 w-4" />
          Save §10 configuration
        </Button>
      </div>
    </Card>
  );
}

function AuditRegister({ audits }: { audits: DataAuditRow[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    auditor: "",
    scope: "",
    status: "planned" as DataAuditStatus,
    conductedAt: "",
    findings: "",
    reportRef: "",
  });

  async function add() {
    if (!form.auditor.trim()) {
      toast.error("Auditor is required");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/governance/sdf/audit", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          auditor: form.auditor,
          scope: form.scope,
          status: form.status,
          conductedAt: form.conductedAt || null,
          findings: form.findings ? Number(form.findings) : null,
          reportRef: form.reportRef,
        }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({})))?.error);
      toast.success("Audit added");
      setOpen(false);
      setForm({
        auditor: "",
        scope: "",
        status: "planned",
        conductedAt: "",
        findings: "",
        reportRef: "",
      });
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function setStatus(id: string, status: DataAuditStatus) {
    setBusy(true);
    try {
      const res = await fetch(`/api/governance/sdf/audit?id=${id}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          status,
          // Stamp the conduct date when an audit is marked completed.
          ...(status === "completed"
            ? { conductedAt: new Date().toISOString().slice(0, 10) }
            : {}),
        }),
      });
      if (!res.ok) throw new Error("Failed");
      toast.success("Updated");
      router.refresh();
    } catch {
      toast.error("Failed");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (!confirm("Delete this audit record?")) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/governance/sdf/audit?id=${id}`, {
        method: "DELETE",
        credentials: "include",
        headers: csrfHeaders(),
      });
      if (!res.ok) throw new Error("Failed");
      toast.success("Deleted");
      router.refresh();
    } catch {
      toast.error("Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
          Independent data audits · §10(2)(b)
        </p>
        <Button size="sm" variant="secondary" onClick={() => setOpen(!open)}>
          <Plus className="mr-1.5 h-4 w-4" />
          Add audit
        </Button>
      </div>

      {open && (
        <div className="border-border mb-4 grid gap-2 rounded-lg border p-3 sm:grid-cols-2">
          <input
            placeholder="Independent auditor / firm *"
            value={form.auditor}
            onChange={(e) => setForm({ ...form, auditor: e.target.value })}
            className={cls}
          />
          <select
            value={form.status}
            onChange={(e) =>
              setForm({ ...form, status: e.target.value as DataAuditStatus })
            }
            aria-label="Audit status"
            className={cls}
          >
            {AUDIT_STATUS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={form.conductedAt}
            onChange={(e) => setForm({ ...form, conductedAt: e.target.value })}
            className={cls}
          />
          <input
            type="number"
            placeholder="Findings (count)"
            value={form.findings}
            onChange={(e) => setForm({ ...form, findings: e.target.value })}
            className={cls}
          />
          <input
            placeholder="Report reference"
            value={form.reportRef}
            onChange={(e) => setForm({ ...form, reportRef: e.target.value })}
            className={cls}
          />
          <input
            placeholder="Scope"
            value={form.scope}
            onChange={(e) => setForm({ ...form, scope: e.target.value })}
            className={cls}
          />
          <div className="sm:col-span-2">
            <Button disabled={busy} onClick={add}>
              Save audit
            </Button>
          </div>
        </div>
      )}

      {audits.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          No data audits recorded. An SDF must have an independent auditor carry
          out periodic data audits (§10(2)(b)/(c)).
        </p>
      ) : (
        <div className="border-border overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-surface text-text-tertiary text-left text-xs">
              <tr>
                <th className="px-3 py-2 font-medium">Auditor</th>
                <th className="px-3 py-2 font-medium">Conducted</th>
                <th className="px-3 py-2 font-medium">Findings</th>
                <th className="px-3 py-2 font-medium">Status</th>
                <th className="px-3 py-2 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody>
              {audits.map((a) => (
                <tr key={a.id} className="border-border border-t">
                  <td className="px-3 py-2">
                    <div className="font-medium">{a.auditor}</div>
                    {a.scope && (
                      <div className="text-text-tertiary text-xs">
                        {a.scope}
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-2 tabular-nums">
                    {a.conductedAt ?? "—"}
                  </td>
                  <td className="px-3 py-2 tabular-nums">
                    {a.findings ?? "—"}
                  </td>
                  <td className="px-3 py-2">
                    <select
                      value={a.status}
                      disabled={busy}
                      onChange={(e) =>
                        setStatus(a.id, e.target.value as DataAuditStatus)
                      }
                      className="border-border rounded-md border px-1.5 py-1 text-xs"
                    >
                      {AUDIT_STATUS.map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-3 py-2 text-right">
                    <button
                      disabled={busy}
                      onClick={() => remove(a.id)}
                      className="text-text-tertiary hover:text-danger text-xs"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
