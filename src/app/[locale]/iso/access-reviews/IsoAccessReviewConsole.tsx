"use client";

import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { Button, Input, Badge, TableCard } from "@/components/ui";
import { Drawer } from "@/components/Drawer";
import {
  ACCESS_REVIEW_CADENCES,
  ACCESS_REVIEW_STATUSES,
} from "@/lib/iso/access-review";
import { csrfHeaders } from "@/lib/csrf";
import { Plus, Trash2 } from "lucide-react";

type Campaign = {
  id: string;
  name: string;
  scope: string;
  reviewerRole: string | null;
  cadence: string;
  status: string;
  dueDate: string | null;
  completedAt: string | null;
  entriesReviewed: number | null;
  accessRevoked: number | null;
  controlCodes: string[];
  notes: string | null;
  overdue: boolean;
};

const STATUS_VARIANT: Record<
  string,
  "neutral" | "warning" | "danger" | "success"
> = {
  planned: "neutral",
  in_progress: "warning",
  completed: "success",
  cancelled: "neutral",
};

const CADENCE_LABEL: Record<string, string> = {
  none: "One-off",
  monthly: "Monthly",
  quarterly: "Quarterly",
  semiannual: "Semi-annual",
  annual: "Annual",
};

export function IsoAccessReviewConsole({
  campaigns,
}: {
  campaigns: Campaign[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [scope, setScope] = useState("");
  const [reviewerRole, setReviewerRole] = useState("");
  const [cadence, setCadence] = useState("quarterly");
  const [dueDate, setDueDate] = useState("");

  async function create() {
    if (!name.trim() || !scope.trim()) {
      setError("A name and the scope reviewed are both required.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/iso/access-reviews", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          name,
          scope,
          reviewerRole: reviewerRole || null,
          cadence,
          dueDate: dueDate || null,
        }),
      });
      if (!res.ok) {
        const b = await res.json().catch(() => null);
        setError(b?.error ?? "Could not add the campaign.");
        return;
      }
      setName("");
      setScope("");
      setReviewerRole("");
      setCadence("quarterly");
      setDueDate("");
      setOpen(false);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error.");
    } finally {
      setBusy(false);
    }
  }

  async function patch(id: string, data: Record<string, unknown>) {
    setBusy(true);
    try {
      const res = await fetch(`/api/iso/access-reviews/${id}`, {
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

  async function remove(id: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/iso/access-reviews/${id}`, {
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
          <Plus className="mr-1 h-4 w-4" /> Add campaign
        </Button>
      </div>

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        ariaLabel="Add access-review campaign"
        title="Add access-review campaign"
        subtitle="Annex A 5.18 — a periodic recertification of access over a system or group"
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
            <Button size="sm" onClick={create} disabled={busy}>
              {busy ? "Saving…" : "Add campaign"}
            </Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium sm:col-span-2">
            Campaign
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Q2 Production AWS access review"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium sm:col-span-2">
            Scope reviewed
            <Input
              value={scope}
              onChange={(e) => setScope(e.target.value)}
              placeholder="e.g. AWS production IAM / Finance SharePoint"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium">
            Reviewer (role)
            <Input
              value={reviewerRole}
              onChange={(e) => setReviewerRole(e.target.value)}
              placeholder="e.g. Platform lead"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium">
            Cadence
            <select
              value={cadence}
              onChange={(e) => setCadence(e.target.value)}
              className="border-border bg-card rounded-btn mt-1 block w-full border px-2 py-2 text-sm"
            >
              {ACCESS_REVIEW_CADENCES.map((c) => (
                <option key={c} value={c}>
                  {CADENCE_LABEL[c] ?? c}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium sm:col-span-2">
            Due date
            <Input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="mt-1"
            />
          </label>
        </div>
        {error && <p className="text-danger mt-2 text-sm">{error}</p>}
      </Drawer>

      {campaigns.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          No access-review campaigns yet. Schedule periodic recertification of
          access over your systems and groups, record how many entries were
          reviewed and how many rights were revoked (Annex A 5.18).
        </p>
      ) : (
        <TableCard>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-surface-muted/60 border-border text-text-tertiary border-b text-left text-[11px] tracking-wide uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Campaign</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Due</th>
                  <th className="px-4 py-3 font-semibold">Outcome (5.18)</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-border divide-y">
                {campaigns.map((c) => (
                  <AccessReviewRow
                    key={c.id}
                    campaign={c}
                    busy={busy}
                    patch={patch}
                    remove={remove}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </TableCard>
      )}
    </div>
  );
}

function AccessReviewRow({
  campaign: c,
  busy,
  patch,
  remove,
}: {
  campaign: Campaign;
  busy: boolean;
  patch: (id: string, data: Record<string, unknown>) => void;
  remove: (id: string) => void;
}) {
  const [editOutcome, setEditOutcome] = useState(false);
  const [reviewed, setReviewed] = useState(
    c.entriesReviewed != null ? String(c.entriesReviewed) : "",
  );
  const [revoked, setRevoked] = useState(
    c.accessRevoked != null ? String(c.accessRevoked) : "",
  );

  return (
    <tr className="hover:bg-surface-muted/60 align-top transition">
      <td className="px-4 py-3">
        <p className="font-medium">{c.name}</p>
        <p className="text-muted-foreground text-xs">
          {c.scope}
          {c.reviewerRole ? ` · ${c.reviewerRole}` : ""} ·{" "}
          {CADENCE_LABEL[c.cadence] ?? c.cadence}
        </p>
      </td>
      <td className="px-4 py-3">
        <select
          value={c.status}
          disabled={busy}
          aria-label="Status"
          onChange={(e) => patch(c.id, { status: e.target.value })}
          className="border-border bg-card rounded-btn border px-2 py-1 text-xs"
        >
          {ACCESS_REVIEW_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.replace("_", " ")}
            </option>
          ))}
        </select>
        <div className="mt-1">
          <Badge
            variant={STATUS_VARIANT[c.status] ?? "neutral"}
            className="capitalize"
          >
            {c.status.replace("_", " ")}
          </Badge>
        </div>
      </td>
      <td className="px-4 py-3 text-xs tabular-nums">
        <span className="text-muted-foreground">{c.dueDate ?? "—"}</span>
        {c.overdue && (
          <span className="text-danger ml-1 font-semibold">overdue</span>
        )}
      </td>
      <td className="px-4 py-3 text-xs">
        {editOutcome ? (
          <div className="flex flex-col gap-1">
            <label className="text-muted-foreground">
              Entries reviewed
              <Input
                type="number"
                min={0}
                value={reviewed}
                onChange={(e) => setReviewed(e.target.value)}
                className="mt-0.5 h-7 w-24 text-xs"
              />
            </label>
            <label className="text-muted-foreground">
              Access revoked
              <Input
                type="number"
                min={0}
                value={revoked}
                onChange={(e) => setRevoked(e.target.value)}
                className="mt-0.5 h-7 w-24 text-xs"
              />
            </label>
            <div className="flex gap-2">
              <Button
                size="sm"
                disabled={busy}
                onClick={() => {
                  patch(c.id, {
                    entriesReviewed: reviewed.trim() ? Number(reviewed) : null,
                    accessRevoked: revoked.trim() ? Number(revoked) : null,
                  });
                  setEditOutcome(false);
                }}
              >
                Save
              </Button>
              <button
                type="button"
                onClick={() => setEditOutcome(false)}
                className="text-muted-foreground text-xs underline"
              >
                cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="text-muted-foreground">
            {c.entriesReviewed != null || c.accessRevoked != null ? (
              <span>
                {c.entriesReviewed ?? 0} reviewed · {c.accessRevoked ?? 0}{" "}
                revoked{" "}
              </span>
            ) : (
              <span className="text-text-tertiary">—</span>
            )}
            <button
              type="button"
              onClick={() => setEditOutcome(true)}
              className="ml-1 underline"
            >
              edit
            </button>
          </div>
        )}
      </td>
      <td className="px-4 py-3 text-right">
        <button
          type="button"
          onClick={() => remove(c.id)}
          disabled={busy}
          className="text-danger inline-flex items-center gap-1 text-xs"
          aria-label="Delete campaign"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </td>
    </tr>
  );
}
