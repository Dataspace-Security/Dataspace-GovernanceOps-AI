"use client";

import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { Button, Input, Badge } from "@/components/ui";
import { Drawer } from "@/components/Drawer";
import { Plus, Trash2, Sparkles } from "lucide-react";
import {
  ISO_OBLIGATION_TYPES,
  ISO_CADENCES,
  obligationTypeLabel,
  type IsoObligationStatus,
} from "@/lib/iso/obligations";
import { csrfHeaders } from "@/lib/csrf";

type Obligation = {
  id: string;
  type: string;
  title: string;
  ownerRole: string | null;
  cadence: string;
  dueDate: string;
  status: IsoObligationStatus;
  completedAt: string | null;
};

const statusBadge: Record<
  IsoObligationStatus,
  "neutral" | "warning" | "danger" | "success"
> = {
  upcoming: "neutral",
  due: "warning",
  overdue: "danger",
  completed: "success",
};

export function IsoObligationRegister({
  obligations,
}: {
  obligations: Obligation[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [type, setType] = useState<string>(ISO_OBLIGATION_TYPES[0].key);
  const [title, setTitle] = useState("");
  const [ownerRole, setOwnerRole] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [cadence, setCadence] = useState<string>("annual");

  async function create() {
    if (!title.trim() || !dueDate) {
      setError("Title and due date are required.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/iso/obligations", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ type, title, ownerRole, dueDate, cadence }),
      });
      if (!res.ok) {
        const b = await res.json().catch(() => null);
        setError(b?.error ?? "Could not save.");
        return;
      }
      setTitle("");
      setOwnerRole("");
      setDueDate("");
      setOpen(false);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error.");
    } finally {
      setBusy(false);
    }
  }

  async function seed() {
    setBusy(true);
    try {
      const res = await fetch("/api/iso/obligations", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ action: "seed" }),
      });
      if (res.ok) router.refresh();
    } catch {
      console.error("Failed to seed obligations");
    } finally {
      setBusy(false);
    }
  }

  async function act(id: string, action: "complete" | "reopen") {
    setBusy(true);
    try {
      const res = await fetch(`/api/iso/obligations/${id}`, {
        method: "PATCH",
        headers: { ...csrfHeaders(), "content-type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (res.ok) router.refresh();
    } catch {
      console.error(`Failed to ${action} obligation ${id}`);
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/iso/obligations/${id}`, {
        method: "DELETE",
        headers: { ...csrfHeaders() },
      });
      if (res.ok) router.refresh();
    } catch {
      console.error(`Failed to remove obligation ${id}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap justify-end gap-2">
        <Button size="sm" variant="secondary" onClick={seed} disabled={busy}>
          <Sparkles className="mr-1 h-4 w-4" /> Generate standard schedule
        </Button>
        <Button
          size="sm"
          onClick={() => {
            setError(null);
            setOpen(true);
          }}
        >
          <Plus className="mr-1 h-4 w-4" /> New obligation
        </Button>
      </div>

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        ariaLabel="New obligation"
        title="New obligation"
        subtitle="A recurring ISMS lifecycle obligation with a due date"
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
              {busy ? "Saving…" : "Add obligation"}
            </Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium">
            Type
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="border-border bg-card rounded-btn mt-1 block w-full border px-3 py-2 text-sm"
            >
              {ISO_OBLIGATION_TYPES.map((t) => (
                <option key={t.key} value={t.key}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium">
            Cadence
            <select
              value={cadence}
              onChange={(e) => setCadence(e.target.value)}
              className="border-border bg-card rounded-btn mt-1 block w-full border px-3 py-2 text-sm capitalize"
            >
              {ISO_CADENCES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium sm:col-span-2">
            Title
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. First surveillance audit"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium">
            Owner role
            <Input
              value={ownerRole}
              onChange={(e) => setOwnerRole(e.target.value)}
              placeholder="ISMS Manager"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium">
            Due date
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="border-border bg-card rounded-btn mt-1 block w-full border px-3 py-2 text-sm"
            />
          </label>
        </div>
        {error && <p className="text-danger mt-2 text-sm">{error}</p>}
      </Drawer>

      {obligations.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          No obligations yet. Use “Generate standard schedule” to create the
          baseline ISMS lifecycle obligations.
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {obligations.map((o) => (
            <div
              key={o.id}
              className={`rounded-card border p-3 ${
                o.status === "overdue"
                  ? "border-danger/40 bg-danger-bg"
                  : "border-border bg-card"
              }`}
            >
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="neutral">{obligationTypeLabel(o.type)}</Badge>
                <span className="font-medium">{o.title}</span>
                <Badge variant={statusBadge[o.status]}>{o.status}</Badge>
                <span className="text-muted-foreground text-xs capitalize">
                  {o.cadence}
                </span>
                <span className="text-muted-foreground ml-auto text-xs">
                  Due {o.dueDate}
                  {o.ownerRole ? ` · ${o.ownerRole}` : ""}
                </span>
              </div>
              <div className="mt-2 flex items-center gap-3">
                {o.status === "completed" ? (
                  <button
                    type="button"
                    onClick={() => act(o.id, "reopen")}
                    disabled={busy}
                    className="text-primary text-xs font-semibold"
                  >
                    Reopen
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => act(o.id, "complete")}
                    disabled={busy}
                    className="text-success text-xs font-semibold"
                  >
                    Mark complete
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => remove(o.id)}
                  disabled={busy}
                  className="text-danger inline-flex items-center gap-1 text-xs"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
