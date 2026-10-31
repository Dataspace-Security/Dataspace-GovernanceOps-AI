"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Plus } from "lucide-react";
import { Button, StatusChip } from "@/components/ui";
import { Drawer } from "@/components/Drawer";
import { MasterDetail } from "@/components/MasterDetail";
import {
  SOC_TYPE_LABEL,
  SOC_REVIEW_STATUS_ORDER,
  SOC_REVIEW_STATUS_LABEL,
  type SocType,
  type SocReviewStatus,
} from "@/lib/sebi/soc-efficacy";
import { csrfHeaders } from "@/lib/csrf";

export type SocReviewRow = {
  id: string;
  periodLabel: string;
  socType: SocType;
  status: SocReviewStatus;
  efficacyPercent: number | null;
  reviewedAt: string | null;
  submittedAt: string | null;
  reportRef: string | null;
  notes: string | null;
};

const SOC_TYPES: SocType[] = ["in_house", "market", "hybrid"];

function dateInput(iso: string | null): string {
  return iso ? new Date(iso).toISOString().slice(0, 10) : "";
}
function toIso(d: string): string | null {
  return d ? new Date(d + "T00:00:00.000Z").toISOString() : null;
}

/**
 * SOC efficacy register as a master–detail explorer (mirrors the VAPT/CCI
 * registers): a searchable list of review periods on the left, the selected
 * review's live editor on the right. Create lives in a right-side Drawer.
 */
export function SocEfficacyRegister({ rows }: { rows: SocReviewRow[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [period, setPeriod] = useState("");
  const [socType, setSocType] = useState<SocType>("market");
  const [busy, setBusy] = useState(false);

  async function create() {
    if (!period.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/sebi/soc-efficacy", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ periodLabel: period.trim(), socType }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Failed");
      toast.success("Review added");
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
          <Plus className="mr-1 h-4 w-4" /> New SOC review
        </Button>
      </div>

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        ariaLabel="New SOC review"
        title="New SOC review"
        subtitle="Annexure-N — open a SOC functional-efficacy review period"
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
              {busy ? "…" : "Add review"}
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
            SOC type
            <select
              value={socType}
              onChange={(e) => setSocType(e.target.value as SocType)}
              className={cls}
            >
              {SOC_TYPES.map((t) => (
                <option key={t} value={t}>
                  {SOC_TYPE_LABEL[t]}
                </option>
              ))}
            </select>
          </label>
        </div>
      </Drawer>

      {rows.length === 0 ? (
        <p className="text-muted-foreground mt-4 text-sm">
          No SOC efficacy reviews yet. Add a review period, record the
          Annexure-N efficacy and track it to submission.
        </p>
      ) : (
        <MasterDetail
          items={rows}
          getId={(r) => r.id}
          search={(r, q) =>
            `${r.periodLabel} ${SOC_TYPE_LABEL[r.socType]} ${SOC_REVIEW_STATUS_LABEL[r.status]}`
              .toLowerCase()
              .includes(q)
          }
          searchPlaceholder="Search reviews"
          renderRow={(r, active) => {
            const dot =
              r.efficacyPercent !== null
                ? r.efficacyPercent >= 60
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
                    {SOC_TYPE_LABEL[r.socType]} ·{" "}
                    {SOC_REVIEW_STATUS_LABEL[r.status]}
                  </span>
                </span>
              </span>
            );
          }}
          renderDetail={(r) => (
            <SocReviewDetail row={r} onChanged={() => router.refresh()} />
          )}
        />
      )}
    </div>
  );
}

/**
 * Right-pane detail for the selected review — header summary + the live editor.
 * MasterDetail re-mounts this by row id, so the editor resets per selection.
 */
function SocReviewDetail({
  row: r,
  onChanged,
}: {
  row: SocReviewRow;
  onChanged: () => void;
}) {
  return (
    <div className="p-6">
      <div className="mb-1 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate text-xl font-bold tracking-tight">
              {r.periodLabel}
            </h2>
            <StatusChip tone={r.status === "submitted" ? "ok" : "idle"}>
              {SOC_REVIEW_STATUS_LABEL[r.status]}
            </StatusChip>
          </div>
          <p className="text-text-tertiary mt-0.5 truncate text-xs">
            {SOC_TYPE_LABEL[r.socType]}
          </p>
        </div>
        {r.efficacyPercent !== null ? (
          <StatusChip tone={r.efficacyPercent >= 60 ? "ok" : "bad"}>
            Efficacy {r.efficacyPercent}%
          </StatusChip>
        ) : (
          <span className="text-text-tertiary shrink-0 text-xs">
            Not measured
          </span>
        )}
      </div>
      <SocReviewEditor row={r} onChanged={onChanged} />
    </div>
  );
}

function SocReviewEditor({
  row: r,
  onChanged,
}: {
  row: SocReviewRow;
  onChanged: () => void;
}) {
  const [status, setStatus] = useState<SocReviewStatus>(r.status);
  const [efficacy, setEfficacy] = useState(
    r.efficacyPercent !== null ? String(r.efficacyPercent) : "",
  );
  const [reviewed, setReviewed] = useState(dateInput(r.reviewedAt));
  const [submitted, setSubmitted] = useState(dateInput(r.submittedAt));
  const [reportRef, setReportRef] = useState(r.reportRef ?? "");
  const [notes, setNotes] = useState(r.notes ?? "");
  const [busy, setBusy] = useState(false);

  const cls =
    "border-border focus:ring-primary/30 rounded-md border px-2 py-1.5 text-sm focus:ring-2 focus:outline-none";

  async function save() {
    const parsed = efficacy.trim() === "" ? null : Number(efficacy);
    if (
      parsed !== null &&
      (Number.isNaN(parsed) || parsed < 0 || parsed > 100)
    ) {
      toast.error("Efficacy must be 0–100");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/sebi/soc-efficacy/${r.id}`, {
        method: "PATCH",
        headers: { ...csrfHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          efficacyPercent: parsed,
          reviewedAt: toIso(reviewed),
          submittedAt: toIso(submitted),
          reportRef: reportRef.trim() || null,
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
    if (!confirm("Delete this SOC review?")) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/sebi/soc-efficacy/${r.id}`, {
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
            onChange={(e) => setStatus(e.target.value as SocReviewStatus)}
            className={cls}
          >
            {SOC_REVIEW_STATUS_ORDER.map((s) => (
              <option key={s} value={s}>
                {SOC_REVIEW_STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          Efficacy % (Annexure-N)
          <input
            type="number"
            min={0}
            max={100}
            value={efficacy}
            onChange={(e) => setEfficacy(e.target.value)}
            className={cls}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          Report reference
          <input
            value={reportRef}
            onChange={(e) => setReportRef(e.target.value)}
            placeholder="Report ref / link"
            className={cls}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          Reviewed on
          <input
            type="date"
            value={reviewed}
            onChange={(e) => setReviewed(e.target.value)}
            className={cls}
          />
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
      </div>

      <label className="mt-3 flex flex-col gap-1 text-xs font-medium">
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
