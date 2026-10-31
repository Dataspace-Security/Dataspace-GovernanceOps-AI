"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Plus } from "lucide-react";
import { Button, StatusChip } from "@/components/ui";
import { Drawer } from "@/components/Drawer";
import { MasterDetail } from "@/components/MasterDetail";
import {
  EXCEPTION_CATEGORIES,
  EXCEPTION_CATEGORY_LABEL,
  EXCEPTION_SOURCE_LABEL,
  EXCEPTION_RISK_RATINGS,
  type ExceptionSource,
  type ExceptionCategory,
} from "@/lib/sebi/exceptions";
import { csrfHeaders } from "@/lib/csrf";

export type ExceptionRow = {
  id: string;
  title: string;
  source: ExceptionSource;
  category: ExceptionCategory;
  riskRating: string;
  boardApproved: boolean;
  approvedTimeline: string | null;
  closed: boolean;
  description: string | null;
  notes: string | null;
};

const SOURCES: ExceptionSource[] = ["vapt", "cyber_audit", "other"];
const RISK_TONE: Record<string, "ok" | "risk" | "bad" | "idle"> = {
  critical: "bad",
  high: "bad",
  medium: "risk",
  low: "idle",
};

function dateInput(iso: string | null): string {
  return iso ? new Date(iso).toISOString().slice(0, 10) : "";
}
function toIso(d: string): string | null {
  return d ? new Date(d + "T00:00:00.000Z").toISOString() : null;
}

/**
 * Exception register as a master–detail explorer (mirrors the VAPT/submissions/
 * CCI registers): a searchable list of observations on the left, the selected
 * exception's live editor on the right. Logging lives in a right-side Drawer.
 */
export function ExceptionRegister({ rows }: { rows: ExceptionRow[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [source, setSource] = useState<ExceptionSource>("cyber_audit");
  const [category, setCategory] =
    useState<ExceptionCategory>("absence_of_control");
  const [risk, setRisk] = useState<string>("medium");
  const [busy, setBusy] = useState(false);

  async function create() {
    if (!title.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/sebi/exceptions", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          title: title.trim(),
          source,
          category,
          riskRating: risk,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Failed");
      toast.success("Exception logged");
      setTitle("");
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
          <Plus className="mr-1 h-4 w-4" /> Log exception
        </Button>
      </div>

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        ariaLabel="Log exception"
        title="Log exception"
        subtitle="§4.4, Box Item 2 — an open observation after follow-on audit / VAPT"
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
              {busy ? "…" : "Add exception"}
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
              placeholder="Observation summary"
              className={cls}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium">
            Source
            <select
              value={source}
              onChange={(e) => setSource(e.target.value as ExceptionSource)}
              className={cls}
            >
              {SOURCES.map((s) => (
                <option key={s} value={s}>
                  {EXCEPTION_SOURCE_LABEL[s]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium">
            Category (Table 20)
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ExceptionCategory)}
              className={cls}
            >
              {EXCEPTION_CATEGORIES.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium">
            Risk
            <select
              value={risk}
              onChange={(e) => setRisk(e.target.value)}
              className={cls}
            >
              {EXCEPTION_RISK_RATINGS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </label>
          <p className="text-text-tertiary text-xs">
            {EXCEPTION_CATEGORIES.find((c) => c.key === category)?.example}
          </p>
        </div>
      </Drawer>

      {rows.length === 0 ? (
        <p className="text-muted-foreground mt-4 text-sm">
          No exceptions logged. Record open observations after a follow-on audit
          or VAPT and track them to Board-approved closure.
        </p>
      ) : (
        <MasterDetail
          items={rows}
          getId={(r) => r.id}
          search={(r, q) =>
            `${r.title} ${EXCEPTION_SOURCE_LABEL[r.source]} ${EXCEPTION_CATEGORY_LABEL[r.category]} ${r.riskRating}`
              .toLowerCase()
              .includes(q)
          }
          searchPlaceholder="Search exceptions"
          renderRow={(r, active) => {
            const tone = RISK_TONE[r.riskRating] ?? "idle";
            const dot = r.closed
              ? "bg-success"
              : tone === "bad"
                ? "bg-danger"
                : tone === "risk"
                  ? "bg-warning"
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
                    {EXCEPTION_SOURCE_LABEL[r.source]} ·{" "}
                    {EXCEPTION_CATEGORY_LABEL[r.category]}
                  </span>
                </span>
              </span>
            );
          }}
          renderDetail={(r) => (
            <ExceptionDetail row={r} onChanged={() => router.refresh()} />
          )}
        />
      )}
    </div>
  );
}

/**
 * Right-pane detail for the selected exception — header summary + the live
 * editor. MasterDetail re-mounts this by row id, so the editor resets per row.
 */
function ExceptionDetail({
  row: r,
  onChanged,
}: {
  row: ExceptionRow;
  onChanged: () => void;
}) {
  return (
    <div className="p-6">
      <div className="mb-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-xl font-bold tracking-tight">{r.title}</h2>
          <StatusChip tone={RISK_TONE[r.riskRating] ?? "idle"}>
            {r.riskRating}
          </StatusChip>
          <StatusChip tone={r.closed ? "ok" : "idle"}>
            {r.closed ? "Closed" : "Open"}
          </StatusChip>
          {!r.closed && !r.boardApproved && (
            <StatusChip tone="risk">Awaiting board approval</StatusChip>
          )}
        </div>
        <p className="text-text-tertiary mt-0.5 text-xs">
          {EXCEPTION_SOURCE_LABEL[r.source]} ·{" "}
          {EXCEPTION_CATEGORY_LABEL[r.category]}
          {r.approvedTimeline
            ? ` · close by ${new Date(r.approvedTimeline).toLocaleDateString()}`
            : ""}
        </p>
      </div>

      {r.description && (
        <p className="mt-3 text-sm whitespace-pre-wrap">{r.description}</p>
      )}

      <ExceptionEditor row={r} onChanged={onChanged} />
    </div>
  );
}

function ExceptionEditor({
  row: r,
  onChanged,
}: {
  row: ExceptionRow;
  onChanged: () => void;
}) {
  const [risk, setRisk] = useState(r.riskRating);
  const [boardApproved, setBoardApproved] = useState(r.boardApproved);
  const [timeline, setTimeline] = useState(dateInput(r.approvedTimeline));
  const [closed, setClosed] = useState(r.closed);
  const [notes, setNotes] = useState(r.notes ?? "");
  const [busy, setBusy] = useState(false);

  const cls =
    "border-border focus:ring-primary/30 rounded-md border px-2 py-1.5 text-sm focus:ring-2 focus:outline-none";

  async function save() {
    setBusy(true);
    try {
      const res = await fetch(`/api/sebi/exceptions/${r.id}`, {
        method: "PATCH",
        headers: { ...csrfHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({
          riskRating: risk,
          boardApproved,
          approvedTimeline: toIso(timeline),
          closed,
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
    if (!confirm("Delete this exception?")) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/sebi/exceptions/${r.id}`, {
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
          Risk
          <select
            value={risk}
            onChange={(e) => setRisk(e.target.value)}
            className={cls}
          >
            {EXCEPTION_RISK_RATINGS.map((x) => (
              <option key={x} value={x}>
                {x}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          Board-approved closure date
          <input
            type="date"
            value={timeline}
            onChange={(e) => setTimeline(e.target.value)}
            className={cls}
          />
        </label>
        <div className="flex items-end gap-4">
          <label className="flex items-center gap-2 text-xs font-medium">
            <input
              type="checkbox"
              checked={boardApproved}
              onChange={(e) => setBoardApproved(e.target.checked)}
            />
            Board approved
          </label>
          <label className="flex items-center gap-2 text-xs font-medium">
            <input
              type="checkbox"
              checked={closed}
              onChange={(e) => setClosed(e.target.checked)}
            />
            Closed
          </label>
        </div>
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
