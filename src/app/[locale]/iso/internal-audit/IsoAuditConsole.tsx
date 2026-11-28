"use client";

import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { Button, Input, Badge } from "@/components/ui";
import { Drawer } from "@/components/Drawer";
import {
  ISO_AUDIT_STATUSES,
  ISO_FINDING_TYPES,
  ISO_FINDING_STATUSES,
} from "@/lib/iso/audit";
import { csrfHeaders } from "@/lib/csrf";
import { Plus, Trash2 } from "lucide-react";
import { IsoAuditReportButton } from "./IsoAuditReportButton";

type Finding = {
  id: string;
  type: string;
  controlCode: string | null;
  description: string;
  correction: string;
  rootCause: string;
  action: string;
  ownerRole: string;
  dueDate: string;
  status: string;
};
type Audit = {
  id: string;
  title: string;
  scope: string;
  auditorName: string | null;
  scheduledDate: string;
  status: string;
  findings: Finding[];
};

const TYPE_VARIANT: Record<string, "danger" | "warning" | "neutral"> = {
  major: "danger",
  minor: "warning",
  observation: "neutral",
  opportunity: "neutral",
};

export function IsoAuditConsole({ audits }: { audits: Audit[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [scope, setScope] = useState("");
  const [auditorName, setAuditorName] = useState("");
  const [scheduledDate, setScheduledDate] = useState("");

  async function createAudit() {
    if (!title.trim() || !scope.trim()) {
      setError("Title and scope are required.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/iso/audits", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          title,
          scope,
          auditorName: auditorName || null,
          scheduledDate: scheduledDate || null,
        }),
      });
      if (!res.ok) {
        const b = await res.json().catch(() => null);
        setError(b?.error ?? "Could not create the audit.");
        return;
      }
      setTitle("");
      setScope("");
      setAuditorName("");
      setScheduledDate("");
      setOpen(false);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error.");
    } finally {
      setBusy(false);
    }
  }

  async function patchAudit(id: string, data: Record<string, unknown>) {
    setBusy(true);
    try {
      const res = await fetch(`/api/iso/audits/${id}`, {
        method: "PATCH",
        headers: { ...csrfHeaders(), "content-type": "application/json" },
        body: JSON.stringify(data),
      });
      if (res.ok) router.refresh();
    } catch (e) {
      console.error(e);
    } finally {
      setBusy(false);
    }
  }

  async function removeAudit(id: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/iso/audits/${id}`, {
        method: "DELETE",
        headers: { ...csrfHeaders() },
      });
      if (res.ok) router.refresh();
    } catch (e) {
      console.error(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="mb-3 flex justify-end">
        <Button
          size="sm"
          onClick={() => {
            setError(null);
            setOpen(true);
          }}
        >
          <Plus className="mr-1 h-4 w-4" /> New audit
        </Button>
      </div>

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        ariaLabel="New internal audit"
        title="New internal audit"
        subtitle="Clause 9.2 — plan an internal ISMS audit"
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
            <Button size="sm" onClick={createAudit} disabled={busy}>
              {busy ? "Saving…" : "Create audit"}
            </Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium sm:col-span-2">
            Audit title
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Annex A.8 Technological controls audit"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium sm:col-span-2">
            Scope &amp; criteria
            <textarea
              value={scope}
              onChange={(e) => setScope(e.target.value)}
              rows={2}
              placeholder="Clauses / Annex A controls / units in scope"
              className="border-border bg-card rounded-card mt-1 w-full border px-3 py-2 text-sm"
            />
          </label>
          <label className="text-sm font-medium">
            Auditor (impartial to area)
            <Input
              value={auditorName}
              onChange={(e) => setAuditorName(e.target.value)}
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium">
            Scheduled date
            <input
              type="date"
              value={scheduledDate}
              onChange={(e) => setScheduledDate(e.target.value)}
              className="border-border bg-card rounded-btn mt-1 block w-full border px-3 py-2 text-sm"
            />
          </label>
        </div>
        {error && <p className="text-danger mt-2 text-sm">{error}</p>}
      </Drawer>

      {audits.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          No internal audits yet. Plan your first audit to start the programme.
        </p>
      ) : (
        <div className="flex flex-col gap-4">
          {audits.map((a) => (
            <div
              key={a.id}
              className="rounded-card border-border bg-card border p-4"
            >
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-semibold">{a.title}</span>
                {a.scheduledDate && (
                  <span className="text-muted-foreground text-xs">
                    {a.scheduledDate}
                  </span>
                )}
                {a.auditorName && (
                  <span className="text-muted-foreground text-xs">
                    · {a.auditorName}
                  </span>
                )}
                <select
                  value={a.status}
                  disabled={busy}
                  onChange={(e) => patchAudit(a.id, { status: e.target.value })}
                  className="border-border bg-card rounded-btn ml-auto border px-2 py-1 text-xs capitalize"
                >
                  {ISO_AUDIT_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => removeAudit(a.id)}
                  disabled={busy}
                  className="text-danger inline-flex items-center gap-1 text-xs"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="text-muted-foreground mt-1 text-sm">{a.scope}</p>

              <div className="mt-3 border-t pt-3">
                <p className="text-text-tertiary mb-2 text-xs font-semibold tracking-wide uppercase">
                  Findings &amp; corrective action ({a.findings.length})
                </p>
                <div className="flex flex-col gap-2">
                  {a.findings.map((f) => (
                    <FindingRow key={f.id} finding={f} busy={busy} />
                  ))}
                </div>
                <AddFinding auditId={a.id} />
              </div>

              <IsoAuditReportButton auditId={a.id} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function AddFinding({ auditId }: { auditId: string }) {
  const router = useRouter();
  const [type, setType] = useState("minor");
  const [controlCode, setControlCode] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);

  async function add() {
    if (!description.trim()) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/iso/audits/${auditId}/findings`, {
        method: "POST",
        headers: { ...csrfHeaders(), "content-type": "application/json" },
        body: JSON.stringify({
          type,
          controlCode: controlCode || null,
          description,
        }),
      });
      if (res.ok) {
        setDescription("");
        setControlCode("");
        setType("minor");
        router.refresh();
      }
    } catch (e) {
      console.error(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-2 flex flex-wrap items-end gap-2">
      <select
        value={type}
        onChange={(e) => setType(e.target.value)}
        className="border-border bg-card rounded-btn border px-2 py-1.5 text-xs capitalize"
      >
        {ISO_FINDING_TYPES.map((t) => (
          <option key={t} value={t}>
            {t}
          </option>
        ))}
      </select>
      <Input
        value={controlCode}
        onChange={(e) => setControlCode(e.target.value)}
        placeholder="A.8.8"
        className="w-24"
      />
      <Input
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder="Finding description"
        className="min-w-48 flex-1"
      />
      <Button size="sm" variant="secondary" onClick={add} disabled={busy}>
        Add finding
      </Button>
    </div>
  );
}

function FindingRow({ finding, busy }: { finding: Finding; busy: boolean }) {
  const router = useRouter();
  const [edit, setEdit] = useState(false);
  const [correction, setCorrection] = useState(finding.correction);
  const [rootCause, setRootCause] = useState(finding.rootCause);
  const [action, setAction] = useState(finding.action);
  const [ownerRole, setOwnerRole] = useState(finding.ownerRole);
  const [dueDate, setDueDate] = useState(finding.dueDate);
  const [saving, setSaving] = useState(false);

  async function patch(data: Record<string, unknown>) {
    setSaving(true);
    try {
      const res = await fetch(`/api/iso/audit-findings/${finding.id}`, {
        method: "PATCH",
        headers: { ...csrfHeaders(), "content-type": "application/json" },
        body: JSON.stringify(data),
      });
      if (res.ok) {
        setEdit(false);
        router.refresh();
      }
    } catch (e) {
      console.error(e);
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    try {
      const res = await fetch(`/api/iso/audit-findings/${finding.id}`, {
        method: "DELETE",
        headers: { ...csrfHeaders() },
      });
      if (res.ok) router.refresh();
    } catch (e) {
      console.error(e);
    }
  }

  const ta =
    "border-border bg-surface-muted rounded-card w-full border px-2 py-1.5 text-sm";

  return (
    <div className="rounded-card border-border border p-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={TYPE_VARIANT[finding.type] ?? "neutral"}>
          {finding.type.toUpperCase()}
        </Badge>
        {finding.controlCode && (
          <span className="text-text-tertiary font-mono text-[11px]">
            {finding.controlCode}
          </span>
        )}
        <span className="min-w-0 flex-1 text-sm">{finding.description}</span>
        <select
          value={finding.status}
          disabled={busy || saving}
          onChange={(e) => patch({ status: e.target.value })}
          className="border-border bg-card rounded-btn border px-2 py-0.5 text-[11px] capitalize"
        >
          {ISO_FINDING_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => setEdit((v) => !v)}
          className="text-muted-foreground hover:text-foreground text-xs"
        >
          CAPA
        </button>
        <button
          type="button"
          onClick={remove}
          className="text-danger text-xs"
          aria-label="Delete finding"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
      {edit && (
        <div className="mt-2 grid gap-2">
          <textarea
            value={correction}
            onChange={(e) => setCorrection(e.target.value)}
            rows={1}
            placeholder="Immediate correction"
            className={ta}
          />
          <textarea
            value={rootCause}
            onChange={(e) => setRootCause(e.target.value)}
            rows={1}
            placeholder="Root cause"
            className={ta}
          />
          <textarea
            value={action}
            onChange={(e) => setAction(e.target.value)}
            rows={1}
            placeholder="Corrective action"
            className={ta}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Input
              value={ownerRole}
              onChange={(e) => setOwnerRole(e.target.value)}
              placeholder="Owner"
              className="w-40"
            />
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="border-border bg-card rounded-btn border px-2 py-1.5 text-sm"
            />
            <Button
              size="sm"
              disabled={saving}
              onClick={() =>
                patch({
                  correction,
                  rootCause,
                  action,
                  ownerRole: ownerRole || null,
                  dueDate: dueDate || null,
                })
              }
            >
              Save CAPA
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
