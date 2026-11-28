"use client";

import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { Button, Input, Badge, TableCard } from "@/components/ui";
import { Drawer } from "@/components/Drawer";
import { ISO_CHANGE_TYPES, ISO_CHANGE_STATUSES } from "@/lib/iso/changes";
import { csrfHeaders } from "@/lib/csrf";
import { Plus, Trash2 } from "lucide-react";

type Change = {
  id: string;
  title: string;
  description: string;
  reason: string | null;
  impact: string | null;
  changeType: string;
  ownerRole: string | null;
  status: string;
  controlCodes: string[];
  targetDate: string | null;
  implementedAt: string | null;
};

const STATUS_VARIANT: Record<
  string,
  "neutral" | "warning" | "success" | "danger"
> = {
  proposed: "neutral",
  assessed: "warning",
  approved: "warning",
  implemented: "success",
  rejected: "danger",
};

export function IsoChangesConsole({ changes }: { changes: Change[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [reason, setReason] = useState("");
  const [impact, setImpact] = useState("");
  const [changeType, setChangeType] = useState("process");
  const [ownerRole, setOwnerRole] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [controlCodes, setControlCodes] = useState("");

  async function create() {
    if (!title.trim() || !description.trim()) {
      setError("A change title and description are both required.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/iso/changes", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          title,
          description,
          reason: reason || null,
          impact: impact || null,
          changeType,
          ownerRole: ownerRole || null,
          targetDate: targetDate || null,
          controlCodes: controlCodes
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });
      if (!res.ok) {
        const b = await res.json().catch(() => null);
        setError(b?.error ?? "Could not log the change.");
        return;
      }
      setTitle("");
      setDescription("");
      setReason("");
      setImpact("");
      setChangeType("process");
      setOwnerRole("");
      setTargetDate("");
      setControlCodes("");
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
      const res = await fetch(`/api/iso/changes/${id}`, {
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
      const res = await fetch(`/api/iso/changes/${id}`, {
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
          <Plus className="mr-1 h-4 w-4" /> Log change
        </Button>
      </div>

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        ariaLabel="Log ISMS change"
        title="Log ISMS change"
        subtitle="Clause 6.3 — a planned change to the ISMS"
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
              {busy ? "Saving…" : "Log change"}
            </Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium sm:col-span-2">
            Change
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Migrate email to Microsoft 365"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium sm:col-span-2">
            What is changing
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the planned change"
              rows={2}
              className="border-border bg-card rounded-btn mt-1 w-full border px-3 py-2 text-sm"
            />
          </label>
          <label className="text-sm font-medium sm:col-span-2">
            Impact on the ISMS (risk / controls / scope)
            <textarea
              value={impact}
              onChange={(e) => setImpact(e.target.value)}
              placeholder="The impact assessment — what this change means for the ISMS"
              rows={2}
              className="border-border bg-card rounded-btn mt-1 w-full border px-3 py-2 text-sm"
            />
          </label>
          <label className="text-sm font-medium">
            Type
            <select
              value={changeType}
              onChange={(e) => setChangeType(e.target.value)}
              className="border-border bg-card rounded-btn mt-1 block w-full border px-2 py-2 text-sm capitalize"
            >
              {ISO_CHANGE_TYPES.map((t) => (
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
              placeholder="e.g. Head of IT"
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
          <label className="text-sm font-medium">
            Annex A controls (comma-separated)
            <Input
              value={controlCodes}
              onChange={(e) => setControlCodes(e.target.value)}
              placeholder="A.8.9, A.5.23"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium sm:col-span-2">
            Reason (optional)
            <Input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="The driver for this change"
              className="mt-1"
            />
          </label>
        </div>
        {error && <p className="text-danger mt-2 text-sm">{error}</p>}
      </Drawer>

      {changes.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          No changes logged yet. Record planned changes to the ISMS — scope,
          policies, controls, technology — and assess their impact before
          implementing (clause 6.3).
        </p>
      ) : (
        <TableCard>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-surface-muted/60 border-border text-text-tertiary border-b text-left text-[11px] tracking-wide uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Change</th>
                  <th className="px-4 py-3 font-semibold">Impact</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Target</th>
                  <th className="px-4 py-3 font-semibold">Implemented</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-border divide-y">
                {changes.map((c) => (
                  <tr
                    key={c.id}
                    className="hover:bg-surface-muted/60 transition"
                  >
                    <td className="px-4 py-3">
                      <p className="font-medium">{c.title}</p>
                      <p className="text-muted-foreground text-xs">
                        <span className="capitalize">{c.changeType}</span>
                        {c.ownerRole ? ` · ${c.ownerRole}` : ""}
                      </p>
                      {c.controlCodes.length > 0 && (
                        <p className="text-muted-foreground font-mono text-xs">
                          {c.controlCodes.join(", ")}
                        </p>
                      )}
                    </td>
                    <td className="text-muted-foreground max-w-xs px-4 py-3">
                      {c.impact ? (
                        c.impact
                      ) : (
                        <span className="text-danger text-xs">
                          not assessed
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={STATUS_VARIANT[c.status] ?? "neutral"}
                        className="mb-1 capitalize"
                      >
                        {c.status}
                      </Badge>
                      <select
                        value={c.status}
                        disabled={busy}
                        aria-label="Status"
                        onChange={(e) =>
                          patch(c.id, { status: e.target.value })
                        }
                        className="border-border bg-card rounded-btn block border px-2 py-1 text-xs capitalize"
                      >
                        {ISO_CHANGE_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="text-muted-foreground px-4 py-3 text-xs tabular-nums">
                      {c.targetDate ?? "—"}
                    </td>
                    <td className="text-muted-foreground px-4 py-3 text-xs tabular-nums">
                      {c.implementedAt ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => remove(c.id)}
                        disabled={busy}
                        className="text-danger inline-flex items-center gap-1 text-xs"
                        aria-label="Delete change"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </TableCard>
      )}
    </div>
  );
}
