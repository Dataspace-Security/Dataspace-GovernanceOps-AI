"use client";

import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { Button, Input, Badge, TableCard } from "@/components/ui";
import { Drawer } from "@/components/Drawer";
import {
  ISO_IMPROVEMENT_SOURCES,
  ISO_IMPROVEMENT_STATUSES,
  ISO_IMPROVEMENT_PRIORITIES,
} from "@/lib/iso/improvement";
import { csrfHeaders } from "@/lib/csrf";
import { Plus, Trash2 } from "lucide-react";

type Improvement = {
  id: string;
  title: string;
  description: string;
  source: string;
  benefit: string | null;
  outcome: string | null;
  ownerRole: string | null;
  priority: string;
  status: string;
  targetDate: string | null;
  completedAt: string | null;
};

const PRIORITY_VARIANT: Record<string, "neutral" | "warning" | "danger"> = {
  low: "neutral",
  medium: "warning",
  high: "danger",
};

const SOURCE_LABEL: Record<string, string> = {
  audit: "Audit",
  management_review: "Management review",
  risk_review: "Risk review",
  monitoring: "Monitoring",
  incident: "Incident",
  suggestion: "Suggestion",
  other: "Other",
};

export function IsoImprovementConsole({
  improvements,
}: {
  improvements: Improvement[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [source, setSource] = useState("suggestion");
  const [benefit, setBenefit] = useState("");
  const [ownerRole, setOwnerRole] = useState("");
  const [priority, setPriority] = useState("medium");
  const [targetDate, setTargetDate] = useState("");

  async function create() {
    if (!title.trim() || !description.trim()) {
      setError("A title and the opportunity description are both required.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/iso/improvements", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          title,
          description,
          source,
          benefit: benefit || null,
          ownerRole: ownerRole || null,
          priority,
          targetDate: targetDate || null,
        }),
      });
      if (!res.ok) {
        const b = await res.json().catch(() => null);
        setError(b?.error ?? "Could not add the opportunity.");
        return;
      }
      setTitle("");
      setDescription("");
      setSource("suggestion");
      setBenefit("");
      setOwnerRole("");
      setPriority("medium");
      setTargetDate("");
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
      const res = await fetch(`/api/iso/improvements/${id}`, {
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
      const res = await fetch(`/api/iso/improvements/${id}`, {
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
          <Plus className="mr-1 h-4 w-4" /> Add opportunity
        </Button>
      </div>

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        ariaLabel="Add improvement opportunity"
        title="Add improvement opportunity"
        subtitle="Clause 10.1 — a proactive opportunity to improve the ISMS"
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
              {busy ? "Saving…" : "Add opportunity"}
            </Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium sm:col-span-2">
            Opportunity
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Roll out a central secrets vault"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium sm:col-span-2">
            Description
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What is the opportunity and what would change?"
              rows={2}
              className="border-border bg-card rounded-btn mt-1 w-full border px-3 py-2 text-sm"
            />
          </label>
          <label className="text-sm font-medium sm:col-span-2">
            Expected benefit (optional)
            <textarea
              value={benefit}
              onChange={(e) => setBenefit(e.target.value)}
              placeholder="How it improves the suitability, adequacy or effectiveness of the ISMS"
              rows={2}
              className="border-border bg-card rounded-btn mt-1 w-full border px-3 py-2 text-sm"
            />
          </label>
          <label className="text-sm font-medium">
            Source
            <select
              value={source}
              onChange={(e) => setSource(e.target.value)}
              className="border-border bg-card rounded-btn mt-1 block w-full border px-2 py-2 text-sm"
            >
              {ISO_IMPROVEMENT_SOURCES.map((t) => (
                <option key={t} value={t}>
                  {SOURCE_LABEL[t] ?? t}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium">
            Priority
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              className="border-border bg-card rounded-btn mt-1 block w-full border px-2 py-2 text-sm capitalize"
            >
              {ISO_IMPROVEMENT_PRIORITIES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium">
            Owner (role)
            <Input
              value={ownerRole}
              onChange={(e) => setOwnerRole(e.target.value)}
              placeholder="e.g. CISO"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium">
            Target date
            <Input
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              className="mt-1"
            />
          </label>
        </div>
        {error && <p className="text-danger mt-2 text-sm">{error}</p>}
      </Drawer>

      {improvements.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          No improvement opportunities yet. Log the proactive ideas that improve
          the ISMS — from audit observations, management review, monitoring
          results and team suggestions (clause 10.1).
        </p>
      ) : (
        <TableCard>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-surface-muted/60 border-border text-text-tertiary border-b text-left text-[11px] tracking-wide uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Opportunity</th>
                  <th className="px-4 py-3 font-semibold">Expected benefit</th>
                  <th className="px-4 py-3 font-semibold">Priority</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Target</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-border divide-y">
                {improvements.map((i) => (
                  <ImprovementRow
                    key={i.id}
                    improvement={i}
                    busy={busy}
                    patch={patch}
                    remove={remove}
                    sourceLabel={SOURCE_LABEL[i.source] ?? i.source}
                    priorityVariant={PRIORITY_VARIANT[i.priority] ?? "neutral"}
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

function ImprovementRow({
  improvement: i,
  busy,
  patch,
  remove,
  sourceLabel,
  priorityVariant,
}: {
  improvement: Improvement;
  busy: boolean;
  patch: (id: string, data: Record<string, unknown>) => void;
  remove: (id: string) => void;
  sourceLabel: string;
  priorityVariant: "neutral" | "warning" | "danger";
}) {
  const [editOutcome, setEditOutcome] = useState(false);
  const [outcome, setOutcome] = useState(i.outcome ?? "");

  return (
    <tr className="hover:bg-surface-muted/60 align-top transition">
      <td className="px-4 py-3">
        <p className="font-medium">{i.title}</p>
        <p className="text-muted-foreground text-xs">
          {sourceLabel}
          {i.ownerRole ? ` · ${i.ownerRole}` : ""}
        </p>
        <p className="text-muted-foreground mt-1 max-w-xs text-xs">
          {i.description}
        </p>
        {i.status === "implemented" && (
          <div className="mt-1.5">
            {editOutcome ? (
              <div className="flex flex-col gap-1">
                <textarea
                  value={outcome}
                  onChange={(e) => setOutcome(e.target.value)}
                  rows={2}
                  placeholder="Realised outcome / improvement achieved"
                  className="border-border bg-card rounded-btn w-full border px-2 py-1 text-xs"
                />
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    disabled={busy}
                    onClick={() => {
                      patch(i.id, { outcome: outcome || null });
                      setEditOutcome(false);
                    }}
                  >
                    Save outcome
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
            ) : i.outcome ? (
              <p className="text-text-tertiary text-xs">
                <span className="font-semibold">Outcome:</span> {i.outcome}{" "}
                <button
                  type="button"
                  onClick={() => setEditOutcome(true)}
                  className="underline"
                >
                  edit
                </button>
              </p>
            ) : (
              <button
                type="button"
                onClick={() => setEditOutcome(true)}
                className="text-muted-foreground text-xs underline"
              >
                + record outcome
              </button>
            )}
          </div>
        )}
      </td>
      <td className="text-muted-foreground max-w-xs px-4 py-3">
        {i.benefit ? i.benefit : <span className="text-xs">—</span>}
      </td>
      <td className="px-4 py-3">
        <Badge variant={priorityVariant} className="capitalize">
          {i.priority}
        </Badge>
      </td>
      <td className="px-4 py-3">
        <select
          value={i.status}
          disabled={busy}
          aria-label="Status"
          onChange={(e) => patch(i.id, { status: e.target.value })}
          className="border-border bg-card rounded-btn border px-2 py-1 text-xs capitalize"
        >
          {ISO_IMPROVEMENT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.replace("_", " ")}
            </option>
          ))}
        </select>
      </td>
      <td className="text-muted-foreground px-4 py-3 text-xs tabular-nums">
        {i.targetDate ?? "—"}
      </td>
      <td className="px-4 py-3 text-right">
        <button
          type="button"
          onClick={() => remove(i.id)}
          disabled={busy}
          className="text-danger inline-flex items-center gap-1 text-xs"
          aria-label="Delete opportunity"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </td>
    </tr>
  );
}
