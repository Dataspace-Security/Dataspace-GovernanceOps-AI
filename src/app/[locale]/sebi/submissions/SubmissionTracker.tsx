"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Plus } from "lucide-react";
import { Button, StatusChip } from "@/components/ui";
import { Drawer } from "@/components/Drawer";
import { MasterDetail } from "@/components/MasterDetail";
import {
  SUBMISSION_KIND_ORDER,
  SUBMISSION_KIND_LABEL,
  SUBMISSION_STATUS_LABEL,
  REPORTING_AUTHORITY_LABEL,
  submissionState,
  type SubmissionKind,
  type SubmissionStatus,
  type SubmissionState,
  type ReportingAuthority,
} from "@/lib/sebi/submissions";
import { csrfHeaders } from "@/lib/csrf";

export type SubmissionRow = {
  id: string;
  kind: SubmissionKind;
  periodLabel: string;
  reportingAuthority: ReportingAuthority;
  status: SubmissionStatus;
  dueAt: string | null;
  submittedAt: string | null;
  acknowledgementRef: string | null;
  notes: string | null;
};

const AUTHORITIES: ReportingAuthority[] = [
  "stock_exchanges_depositories",
  "basl",
  "sebi",
];

const STATE_TONE: Record<SubmissionState, "ok" | "risk" | "bad" | "idle"> = {
  acknowledged: "ok",
  submitted: "ok",
  pending: "idle",
  overdue: "bad",
};
const STATE_LABEL: Record<SubmissionState, string> = {
  acknowledged: "Acknowledged",
  submitted: "Submitted",
  pending: "Pending",
  overdue: "Overdue",
};
const STATE_DOT: Record<SubmissionState, string> = {
  acknowledged: "bg-success",
  submitted: "bg-success",
  pending: "bg-text-tertiary",
  overdue: "bg-danger",
};

function fmt(iso: string | null): string {
  return iso ? new Date(iso).toLocaleDateString() : "—";
}
function dateInput(iso: string | null): string {
  return iso ? new Date(iso).toISOString().slice(0, 10) : "";
}
function toIso(d: string): string | null {
  return d ? new Date(d + "T00:00:00.000Z").toISOString() : null;
}

/**
 * SEBI submission tracker as a master–detail explorer (mirrors the VAPT/ISO
 * Risk registers): a searchable list of filings on the left, the selected
 * filing's live update panel on the right. Create lives in a right-side Drawer.
 */
export function SubmissionTracker({
  rows,
  defaultAuthority,
}: {
  rows: SubmissionRow[];
  defaultAuthority: ReportingAuthority;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<SubmissionKind>("vapt_report");
  const [period, setPeriod] = useState("");
  const [authority, setAuthority] =
    useState<ReportingAuthority>(defaultAuthority);
  const [due, setDue] = useState("");
  const [busy, setBusy] = useState(false);

  async function create() {
    if (!period.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/sebi/submissions", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          kind,
          periodLabel: period.trim(),
          reportingAuthority: authority,
          dueAt: toIso(due),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Failed");
      toast.success("Submission added");
      setPeriod("");
      setDue("");
      setOpen(false);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  const cls =
    "border-border focus:ring-primary/30 rounded-md border px-2 py-1.5 text-sm focus:ring-2 focus:outline-none";

  return (
    <div className="mt-6">
      <div className="mb-3 flex justify-end">
        <Button size="sm" onClick={() => setOpen(true)}>
          <Plus className="mr-1 h-4 w-4" /> New submission
        </Button>
      </div>

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        ariaLabel="New submission"
        title="New submission"
        subtitle="Tables 17 & 23 — a statutory CSCRF filing and its reporting authority"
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
            <Button
              size="sm"
              onClick={create}
              disabled={busy || !period.trim()}
            >
              {busy ? "…" : "Add submission"}
            </Button>
          </>
        }
      >
        <div className="grid gap-3">
          <label className="flex flex-col gap-1 text-xs font-medium">
            Filing
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value as SubmissionKind)}
              className={cls}
            >
              {SUBMISSION_KIND_ORDER.map((k) => (
                <option key={k} value={k}>
                  {SUBMISSION_KIND_LABEL[k]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium">
            Period
            <input
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              placeholder="H1 FY2026-27"
              className={cls}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium">
            Reporting authority
            <select
              value={authority}
              onChange={(e) =>
                setAuthority(e.target.value as ReportingAuthority)
              }
              className={cls}
            >
              {AUTHORITIES.map((a) => (
                <option key={a} value={a}>
                  {REPORTING_AUTHORITY_LABEL[a]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium">
            Due date
            <input
              type="date"
              value={due}
              onChange={(e) => setDue(e.target.value)}
              className={cls}
            />
          </label>
        </div>
      </Drawer>

      {rows.length === 0 ? (
        <p className="text-muted-foreground mt-4 text-sm">
          No submissions tracked yet. Add the filings you owe to your reporting
          authority and record when each is submitted and acknowledged.
        </p>
      ) : (
        <MasterDetail
          items={rows}
          getId={(r) => r.id}
          search={(r, q) =>
            `${SUBMISSION_KIND_LABEL[r.kind]} ${r.periodLabel} ${REPORTING_AUTHORITY_LABEL[r.reportingAuthority]}`
              .toLowerCase()
              .includes(q)
          }
          searchPlaceholder="Search submissions"
          renderRow={(r, active) => {
            const state = submissionState(
              { status: r.status, dueAt: r.dueAt ? new Date(r.dueAt) : null },
              new Date(),
            );
            return (
              <span className="flex items-start gap-2">
                <span
                  className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${STATE_DOT[state]}`}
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
                    {SUBMISSION_KIND_LABEL[r.kind]}
                  </span>
                  <span className="text-muted-foreground block truncate text-xs">
                    {r.periodLabel} ·{" "}
                    {REPORTING_AUTHORITY_LABEL[r.reportingAuthority]}
                  </span>
                </span>
              </span>
            );
          }}
          renderDetail={(r) => (
            <SubmissionDetail row={r} onChanged={() => router.refresh()} />
          )}
        />
      )}
    </div>
  );
}

/**
 * Right-pane detail/update for the selected filing. MasterDetail re-mounts this
 * by row id, so the editable fields reset to the selected row when it changes.
 */
function SubmissionDetail({
  row: r,
  onChanged,
}: {
  row: SubmissionRow;
  onChanged: () => void;
}) {
  const state = submissionState(
    { status: r.status, dueAt: r.dueAt ? new Date(r.dueAt) : null },
    new Date(),
  );
  const [status, setStatus] = useState<SubmissionStatus>(r.status);
  const [submitted, setSubmitted] = useState(dateInput(r.submittedAt));
  const [ackRef, setAckRef] = useState(r.acknowledgementRef ?? "");
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    try {
      const res = await fetch(`/api/sebi/submissions/${r.id}`, {
        method: "PATCH",
        headers: { ...csrfHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          submittedAt: toIso(submitted),
          acknowledgementRef: ackRef.trim() || null,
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
    if (!confirm("Delete this submission?")) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/sebi/submissions/${r.id}`, {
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
    <div className="p-6">
      <div className="mb-4 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="truncate text-xl font-bold tracking-tight">
            {SUBMISSION_KIND_LABEL[r.kind]}
          </h2>
          <StatusChip tone={STATE_TONE[state]}>{STATE_LABEL[state]}</StatusChip>
        </div>
        <p className="text-text-tertiary mt-0.5 truncate text-xs">
          {r.periodLabel} · {REPORTING_AUTHORITY_LABEL[r.reportingAuthority]}
        </p>
      </div>

      <div className="grid gap-4 text-sm sm:grid-cols-2">
        <Field label="Due" value={fmt(r.dueAt)} />
        <Field label="Submitted" value={fmt(r.submittedAt)} />
        <Field
          label="Acknowledgement ref"
          value={r.acknowledgementRef ?? "—"}
        />
      </div>

      <p className="text-text-tertiary mt-5 mb-2 text-xs font-semibold tracking-wide uppercase">
        Update
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="flex flex-col gap-1 text-xs font-medium">
          Status
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as SubmissionStatus)}
            className={cls}
          >
            {(
              ["pending", "submitted", "acknowledged"] as SubmissionStatus[]
            ).map((s) => (
              <option key={s} value={s}>
                {SUBMISSION_STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          Submitted on
          <input
            type="date"
            value={submitted}
            onChange={(e) => setSubmitted(e.target.value)}
            className={cls}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          Acknowledgement ref
          <input
            value={ackRef}
            onChange={(e) => setAckRef(e.target.value)}
            placeholder="Ref / receipt no."
            className={cls}
          />
        </label>
      </div>

      {r.notes && (
        <div className="mt-4">
          <p className="text-text-tertiary text-xs">Notes</p>
          <p className="mt-0.5 text-sm whitespace-pre-wrap">{r.notes}</p>
        </div>
      )}

      <div className="mt-5 flex items-center gap-2">
        <Button onClick={save} disabled={busy}>
          {busy ? "…" : "Save"}
        </Button>
        <Button variant="ghost" onClick={remove} disabled={busy}>
          Delete
        </Button>
      </div>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-text-tertiary text-xs">{label}</p>
      <p className="mt-0.5 font-medium">{value}</p>
    </div>
  );
}
