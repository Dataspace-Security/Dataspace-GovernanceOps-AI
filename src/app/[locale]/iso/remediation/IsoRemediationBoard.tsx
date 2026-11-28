"use client";

import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { Button, Input, Badge } from "@/components/ui";
import { Drawer } from "@/components/Drawer";
import {
  REMEDIATION_STATUSES,
  REMEDIATION_PRIORITIES,
} from "@/lib/iso/remediation";
import { csrfHeaders } from "@/lib/csrf";
import { Plus, Sparkles, Trash2, AlertTriangle } from "lucide-react";

type Task = {
  id: string;
  title: string;
  detail: string | null;
  source: string;
  controlCode: string | null;
  ownerRole: string | null;
  priority: string;
  status: string;
  dueDate: string | null;
  overdue: boolean;
};

const COLUMNS: { key: string; label: string }[] = [
  { key: "todo", label: "To do" },
  { key: "in_progress", label: "In progress" },
  { key: "done", label: "Done" },
];

const SOURCE_LABEL: Record<string, string> = {
  manual: "Manual",
  soa_gap: "SoA gap",
  stage1: "Stage 1",
  stage2: "Stage 2",
  nonconformity: "Nonconformity",
};

const PRIORITY_VARIANT: Record<string, "neutral" | "warning" | "danger"> = {
  low: "neutral",
  medium: "warning",
  high: "danger",
};

export function IsoRemediationBoard({ tasks }: { tasks: Task[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [detail, setDetail] = useState("");
  const [ownerRole, setOwnerRole] = useState("");
  const [priority, setPriority] = useState("medium");
  const [dueDate, setDueDate] = useState("");

  async function seed() {
    setBusy(true);
    setNote(null);
    try {
      const res = await fetch("/api/iso/remediation", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ action: "seed" }),
      });
      if (res.ok) {
        const b = await res.json().catch(() => null);
        setNote(
          b?.created > 0
            ? `Seeded ${b.created} task${b.created === 1 ? "" : "s"} from gaps.`
            : "No new gaps to seed — the board is up to date.",
        );
        router.refresh();
      }
    } catch (e) {
      console.error(e);
    } finally {
      setBusy(false);
    }
  }

  async function create() {
    if (!title.trim()) {
      setError("A task title is required.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/iso/remediation", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          title,
          detail: detail || null,
          ownerRole: ownerRole || null,
          priority,
          dueDate: dueDate ? new Date(dueDate).toISOString() : null,
        }),
      });
      if (!res.ok) {
        const b = await res.json().catch(() => null);
        setError(b?.error ?? "Could not add the task.");
        return;
      }
      setTitle("");
      setDetail("");
      setOwnerRole("");
      setPriority("medium");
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
      const res = await fetch(`/api/iso/remediation/${id}`, {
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
      const res = await fetch(`/api/iso/remediation/${id}`, {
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
      <div className="mb-3 flex flex-wrap items-center justify-end gap-2">
        {note && (
          <span className="text-muted-foreground mr-auto text-xs">{note}</span>
        )}
        <Button size="sm" variant="secondary" onClick={seed} disabled={busy}>
          <Sparkles className="mr-1 h-4 w-4" /> Seed from gaps
        </Button>
        <Button
          size="sm"
          onClick={() => {
            setError(null);
            setOpen(true);
          }}
        >
          <Plus className="mr-1 h-4 w-4" /> Add task
        </Button>
      </div>

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        ariaLabel="Add remediation task"
        title="Add task"
        subtitle="A corrective action or improvement to track to done (clause 10.1)"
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
              {busy ? "Saving…" : "Add task"}
            </Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium sm:col-span-2">
            Task
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Roll out MFA to all admin accounts"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium">
            Owner (role)
            <Input
              value={ownerRole}
              onChange={(e) => setOwnerRole(e.target.value)}
              placeholder="e.g. Head of IT"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium">
            Priority
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              className="border-border bg-card rounded-btn mt-1 block w-full border px-2 py-2 text-sm capitalize"
            >
              {REMEDIATION_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium">
            Due date
            <Input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium sm:col-span-2">
            Detail (optional)
            <textarea
              value={detail}
              onChange={(e) => setDetail(e.target.value)}
              rows={2}
              placeholder="What needs to happen and why"
              className="border-border bg-card rounded-btn mt-1 w-full border px-3 py-2 text-sm"
            />
          </label>
        </div>
        {error && <p className="text-danger mt-2 text-sm">{error}</p>}
      </Drawer>

      {tasks.length === 0 ? (
        <div className="rounded-card border-border bg-card text-muted-foreground flex flex-col items-center gap-2 border p-12 text-center text-sm">
          <ListChecksEmpty />
          No remediation tasks yet. Use{" "}
          <span className="font-medium">Seed from gaps</span> to build the
          backlog from your current ISMS gaps, or add a task manually.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {COLUMNS.map((col) => {
            const items = tasks.filter((t) => t.status === col.key);
            return (
              <div
                key={col.key}
                className="rounded-card border-border bg-surface-muted/40 border p-3"
              >
                <div className="mb-2 flex items-center justify-between px-1">
                  <span className="text-sm font-semibold">{col.label}</span>
                  <span className="text-text-tertiary text-xs tabular-nums">
                    {items.length}
                  </span>
                </div>
                <div className="flex flex-col gap-2">
                  {items.map((t) => (
                    <div
                      key={t.id}
                      className="rounded-card border-border bg-card border p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-sm font-medium">{t.title}</span>
                        <Badge
                          variant={PRIORITY_VARIANT[t.priority] ?? "neutral"}
                          className="shrink-0 capitalize"
                        >
                          {t.priority}
                        </Badge>
                      </div>
                      {t.detail && (
                        <p className="text-muted-foreground mt-1 text-xs">
                          {t.detail}
                        </p>
                      )}
                      <div className="text-muted-foreground mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                        <span className="bg-surface-muted rounded-full px-2 py-0.5">
                          {SOURCE_LABEL[t.source] ?? t.source}
                        </span>
                        {t.controlCode && (
                          <span className="font-mono">{t.controlCode}</span>
                        )}
                        {t.ownerRole && <span>· {t.ownerRole}</span>}
                        {t.dueDate && (
                          <span
                            className={
                              t.overdue
                                ? "text-danger inline-flex items-center gap-0.5 font-medium"
                                : ""
                            }
                          >
                            {t.overdue && <AlertTriangle className="h-3 w-3" />}
                            due {t.dueDate}
                          </span>
                        )}
                      </div>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <select
                          value={t.status}
                          disabled={busy}
                          aria-label="Status"
                          onChange={(e) =>
                            patch(t.id, { status: e.target.value })
                          }
                          className="border-border bg-card rounded-btn border px-2 py-1 text-xs"
                        >
                          {REMEDIATION_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {COLUMNS.find((c) => c.key === s)?.label ?? s}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => remove(t.id)}
                          disabled={busy}
                          className="text-danger inline-flex items-center text-xs"
                          aria-label="Delete task"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                  {items.length === 0 && (
                    <p className="text-text-tertiary px-1 py-4 text-center text-xs">
                      Nothing here
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function ListChecksEmpty() {
  return <AlertTriangle className="h-5 w-5 opacity-40" />;
}
