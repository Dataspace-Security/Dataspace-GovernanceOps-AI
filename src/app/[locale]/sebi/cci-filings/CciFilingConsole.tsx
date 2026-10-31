"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Plus } from "lucide-react";
import { Button, StatusChip } from "@/components/ui";
import { Drawer } from "@/components/Drawer";
import { MasterDetail } from "@/components/MasterDetail";
import {
  CCI_FILING_STATUS_ORDER,
  CCI_FILING_STATUS_LABEL,
  CCI_FILING_METHOD_LABEL,
  cciBand,
  type CciFilingMethod,
  type CciFilingStatus,
} from "@/lib/sebi/cci-filing";
import { csrfHeaders } from "@/lib/csrf";

export type CciFilingRow = {
  id: string;
  periodLabel: string;
  method: CciFilingMethod;
  status: CciFilingStatus;
  indexValue: number | null;
  band: string | null;
  assessedAt: string | null;
  itCommitteeApprovedAt: string | null;
  submittedAt: string | null;
  notes: string | null;
};

const METHODS: CciFilingMethod[] = ["third_party", "self"];

function dateInput(iso: string | null): string {
  return iso ? new Date(iso).toISOString().slice(0, 10) : "";
}
function toIso(d: string): string | null {
  return d ? new Date(d + "T00:00:00.000Z").toISOString() : null;
}

/**
 * CCI filing console as a master–detail explorer (mirrors the VAPT/submissions
 * registers): a searchable list of filing cycles on the left, the selected
 * filing's live editor on the right. Create lives in a right-side Drawer.
 */
export function CciFilingConsole({
  rows,
  defaultMethod,
}: {
  rows: CciFilingRow[];
  defaultMethod: CciFilingMethod;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [period, setPeriod] = useState("");
  const [method, setMethod] = useState<CciFilingMethod>(defaultMethod);
  const [busy, setBusy] = useState(false);

  async function create() {
    if (!period.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/sebi/cci-filing", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ periodLabel: period.trim(), method }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Failed");
      toast.success("CCI filing added");
      setPeriod("");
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
          <Plus className="mr-1 h-4 w-4" /> New CCI filing
        </Button>
      </div>

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        ariaLabel="New CCI filing"
        title="New CCI filing"
        subtitle="Annexure-K — open a Cyber Capability Index filing cycle"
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
              {busy ? "…" : "Add filing"}
            </Button>
          </>
        }
      >
        <div className="grid gap-3">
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
            Method
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value as CciFilingMethod)}
              className={cls}
            >
              {METHODS.map((m) => (
                <option key={m} value={m}>
                  {CCI_FILING_METHOD_LABEL[m]}
                </option>
              ))}
            </select>
          </label>
        </div>
      </Drawer>

      {rows.length === 0 ? (
        <p className="text-muted-foreground mt-4 text-sm">
          No CCI filings yet. Add a filing cycle, snapshot the computed index
          and track it through approval and submission.
        </p>
      ) : (
        <MasterDetail
          items={rows}
          getId={(r) => r.id}
          search={(r, q) =>
            `${r.periodLabel} ${CCI_FILING_METHOD_LABEL[r.method]} ${CCI_FILING_STATUS_LABEL[r.status]}`
              .toLowerCase()
              .includes(q)
          }
          searchPlaceholder="Search filings"
          renderRow={(r, active) => {
            const dot =
              r.indexValue !== null
                ? r.indexValue >= 60
                  ? "bg-success"
                  : "bg-danger"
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
                    {r.periodLabel}
                  </span>
                  <span className="text-muted-foreground block truncate text-xs">
                    {CCI_FILING_METHOD_LABEL[r.method]} ·{" "}
                    {CCI_FILING_STATUS_LABEL[r.status]}
                  </span>
                </span>
              </span>
            );
          }}
          renderDetail={(r) => (
            <CciFilingDetail row={r} onChanged={() => router.refresh()} />
          )}
        />
      )}
    </div>
  );
}

/**
 * Right-pane detail for the selected filing — header summary + the live editor.
 * MasterDetail re-mounts this by row id, so the editor resets per selection.
 */
function CciFilingDetail({
  row: r,
  onChanged,
}: {
  row: CciFilingRow;
  onChanged: () => void;
}) {
  const band = r.indexValue !== null ? cciBand(r.indexValue) : null;
  return (
    <div className="p-6">
      <div className="mb-1 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate text-xl font-bold tracking-tight">
              {r.periodLabel}
            </h2>
            <StatusChip tone={r.status === "submitted" ? "ok" : "idle"}>
              {CCI_FILING_STATUS_LABEL[r.status]}
            </StatusChip>
          </div>
          <p className="text-text-tertiary mt-0.5 truncate text-xs">
            {CCI_FILING_METHOD_LABEL[r.method]}
          </p>
        </div>
        {r.indexValue !== null && band ? (
          <StatusChip tone={r.indexValue >= 60 ? "ok" : "bad"}>
            Index {r.indexValue} · {band.label}
          </StatusChip>
        ) : (
          <span className="text-text-tertiary shrink-0 text-xs">
            No index yet
          </span>
        )}
      </div>
      <CciFilingEditor row={r} onChanged={onChanged} />
    </div>
  );
}

function CciFilingEditor({
  row: r,
  onChanged,
}: {
  row: CciFilingRow;
  onChanged: () => void;
}) {
  const [status, setStatus] = useState<CciFilingStatus>(r.status);
  const [indexValue, setIndexValue] = useState<string>(
    r.indexValue !== null ? String(r.indexValue) : "",
  );
  const [assessed, setAssessed] = useState(dateInput(r.assessedAt));
  const [approved, setApproved] = useState(dateInput(r.itCommitteeApprovedAt));
  const [submitted, setSubmitted] = useState(dateInput(r.submittedAt));
  const [notes, setNotes] = useState(r.notes ?? "");
  const [busy, setBusy] = useState(false);

  const cls =
    "border-border focus:ring-primary/30 rounded-md border px-2 py-1.5 text-sm focus:ring-2 focus:outline-none";

  async function patch(body: Record<string, unknown>, msg: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/sebi/cci-filing/${r.id}`, {
        method: "PATCH",
        headers: { ...csrfHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Failed");
      toast.success(msg);
      onChanged();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    const parsed = indexValue.trim() === "" ? null : Number(indexValue);
    if (
      parsed !== null &&
      (Number.isNaN(parsed) || parsed < 0 || parsed > 100)
    ) {
      toast.error("Index must be 0–100");
      return;
    }
    await patch(
      {
        status,
        indexValue: parsed,
        assessedAt: toIso(assessed),
        itCommitteeApprovedAt: toIso(approved),
        submittedAt: toIso(submitted),
        notes: notes.trim() || null,
      },
      "Saved",
    );
  }

  async function remove() {
    if (!confirm("Delete this CCI filing?")) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/sebi/cci-filing/${r.id}`, {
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

  return (
    <div className="border-border/60 mt-4 border-t pt-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label className="flex flex-col gap-1 text-xs font-medium">
          Status
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as CciFilingStatus)}
            className={cls}
          >
            {CCI_FILING_STATUS_ORDER.map((s) => (
              <option key={s} value={s}>
                {CCI_FILING_STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          CCI index (0–100)
          <input
            type="number"
            min={0}
            max={100}
            value={indexValue}
            onChange={(e) => setIndexValue(e.target.value)}
            className={cls}
          />
        </label>
        <div className="flex items-end">
          <Button
            size="sm"
            variant="secondary"
            disabled={busy}
            onClick={() => patch({ snapshotIndex: true }, "Index snapshotted")}
          >
            Snapshot live CCI
          </Button>
        </div>
        <label className="flex flex-col gap-1 text-xs font-medium">
          Assessed
          <input
            type="date"
            value={assessed}
            onChange={(e) => setAssessed(e.target.value)}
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
          Submitted
          <input
            type="date"
            value={submitted}
            onChange={(e) => setSubmitted(e.target.value)}
            className={cls}
          />
        </label>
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
