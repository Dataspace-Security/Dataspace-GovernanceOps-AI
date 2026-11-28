"use client";

import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { Button, Input, Badge, TableCard } from "@/components/ui";
import { Drawer } from "@/components/Drawer";
import {
  ISO_OBJECTIVE_STATUSES,
  objectiveProgressPct,
  isMeasurableObjective,
} from "@/lib/iso/objectives";
import { csrfHeaders } from "@/lib/csrf";
import { Plus, Trash2, Check } from "lucide-react";

type Objective = {
  id: string;
  title: string;
  description: string | null;
  ownerRole: string | null;
  metric: string | null;
  unit: string | null;
  baseline: number | null;
  target: number | null;
  current: number | null;
  dueDate: string | null;
  status: string;
  controlCodes: string[];
  lastReviewedAt: string | null;
};

export function IsoObjectivesConsole({
  objectives,
}: {
  objectives: Objective[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [ownerRole, setOwnerRole] = useState("");
  const [metric, setMetric] = useState("");
  const [unit, setUnit] = useState("");
  const [baseline, setBaseline] = useState("");
  const [target, setTarget] = useState("");
  const [current, setCurrent] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [controlCodes, setControlCodes] = useState("");

  const numOrNull = (s: string) => {
    const t = s.trim();
    if (t === "") return null;
    const n = Number(t);
    return Number.isFinite(n) ? n : null;
  };

  async function create() {
    if (!title.trim()) {
      setError("An objective title is required.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/iso/objectives", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          title,
          ownerRole: ownerRole || null,
          metric: metric || null,
          unit: unit || null,
          baseline: numOrNull(baseline),
          target: numOrNull(target),
          current: numOrNull(current),
          dueDate: dueDate || null,
          controlCodes: controlCodes
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });
      if (!res.ok) {
        const b = await res.json().catch(() => null);
        setError(b?.error ?? "Could not add the objective.");
        return;
      }
      setTitle("");
      setOwnerRole("");
      setMetric("");
      setUnit("");
      setBaseline("");
      setTarget("");
      setCurrent("");
      setDueDate("");
      setControlCodes("");
      setOpen(false);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function patch(id: string, data: Record<string, unknown>) {
    setBusy(true);
    try {
      const res = await fetch(`/api/iso/objectives/${id}`, {
        method: "PATCH",
        headers: { ...csrfHeaders(), "content-type": "application/json" },
        body: JSON.stringify(data),
      });
      if (res.ok) router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/iso/objectives/${id}`, {
        method: "DELETE",
        headers: { ...csrfHeaders() },
      });
      if (res.ok) router.refresh();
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
          <Plus className="mr-1 h-4 w-4" /> Add objective
        </Button>
      </div>

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        ariaLabel="Add objective"
        title="Add objective"
        subtitle="Clause 6.2 — set a measurable security objective"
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
              {busy ? "Saving…" : "Add objective"}
            </Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium sm:col-span-2">
            Objective
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Reduce phishing click-through rate"
              className="mt-1"
            />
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
            Due date
            <Input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium sm:col-span-2">
            Measure (how it is evaluated)
            <Input
              value={metric}
              onChange={(e) => setMetric(e.target.value)}
              placeholder="e.g. % of staff failing simulated phishing"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium">
            Baseline
            <Input
              type="number"
              value={baseline}
              onChange={(e) => setBaseline(e.target.value)}
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium">
            Target
            <Input
              type="number"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium">
            Current
            <Input
              type="number"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium">
            Unit
            <Input
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              placeholder="e.g. %, days, count"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium sm:col-span-2">
            Annex A controls (comma-separated, optional)
            <Input
              value={controlCodes}
              onChange={(e) => setControlCodes(e.target.value)}
              placeholder="A.6.3, A.8.7"
              className="mt-1"
            />
          </label>
        </div>
        <p className="text-muted-foreground mt-2 text-xs">
          A measurable objective needs both a measure and a numeric target
          (clause 6.2 b).
        </p>
        {error && <p className="text-danger mt-2 text-sm">{error}</p>}
      </Drawer>

      {objectives.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          No objectives yet. Set the measurable security objectives your ISMS
          will pursue.
        </p>
      ) : (
        <TableCard>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-surface-muted/60 border-border text-text-tertiary border-b text-left text-[11px] tracking-wide uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Objective</th>
                  <th className="px-4 py-3 font-semibold">Owner</th>
                  <th className="px-4 py-3 font-semibold">Measure</th>
                  <th className="px-4 py-3 font-semibold">Progress</th>
                  <th className="px-4 py-3 font-semibold">Due</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Reviewed</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-border divide-y">
                {objectives.map((o) => {
                  const pct = objectiveProgressPct(
                    o.baseline,
                    o.target,
                    o.current,
                  );
                  const measurable = isMeasurableObjective(o);
                  return (
                    <tr
                      key={o.id}
                      className="hover:bg-surface-muted/60 transition"
                    >
                      <td className="px-4 py-3">
                        <p className="font-medium">{o.title}</p>
                        {o.controlCodes.length > 0 && (
                          <p className="text-muted-foreground font-mono text-xs">
                            {o.controlCodes.join(", ")}
                          </p>
                        )}
                        {!measurable && (
                          <span className="text-warning text-xs">
                            not measurable
                          </span>
                        )}
                      </td>
                      <td className="text-muted-foreground px-4 py-3">
                        {o.ownerRole ?? "—"}
                      </td>
                      <td className="px-4 py-3">
                        {o.metric ? (
                          <span>
                            {o.metric}
                            {o.target != null && (
                              <span className="text-muted-foreground block text-xs">
                                {o.baseline ?? "—"} → {o.target}
                                {o.unit ? ` ${o.unit}` : ""}
                              </span>
                            )}
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Input
                            type="number"
                            defaultValue={o.current ?? ""}
                            aria-label="Current value"
                            disabled={busy}
                            onBlur={(e) => {
                              const v = e.target.value.trim();
                              const n = v === "" ? null : Number(v);
                              if (
                                (n === null && o.current !== null) ||
                                (n !== null &&
                                  Number.isFinite(n) &&
                                  n !== o.current)
                              ) {
                                patch(o.id, { current: n });
                              }
                            }}
                            className="w-20"
                          />
                          {pct !== null && (
                            <div className="min-w-[3.5rem]">
                              <div className="bg-border h-1.5 w-12 overflow-hidden rounded-full">
                                <div
                                  className="bg-primary h-full rounded-full"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              <span className="text-muted-foreground text-xs tabular-nums">
                                {pct}%
                              </span>
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="text-muted-foreground px-4 py-3 text-xs tabular-nums">
                        {o.dueDate ?? "—"}
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={o.status}
                          disabled={busy}
                          aria-label="Status"
                          onChange={(e) =>
                            patch(o.id, { status: e.target.value })
                          }
                          className="border-border bg-card rounded-btn border px-2 py-1 text-xs"
                        >
                          {ISO_OBJECTIVE_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s.replace("_", " ")}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        {o.lastReviewedAt ? (
                          <span className="inline-flex items-center gap-1.5">
                            <Badge variant="neutral">
                              <Check className="mr-0.5 inline h-3 w-3" />
                              {o.lastReviewedAt}
                            </Badge>
                            <button
                              type="button"
                              onClick={() => patch(o.id, { reviewed: false })}
                              disabled={busy}
                              className="text-muted-foreground text-xs underline"
                            >
                              clear
                            </button>
                          </span>
                        ) : (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => patch(o.id, { reviewed: true })}
                            disabled={busy}
                          >
                            Mark reviewed
                          </Button>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => remove(o.id)}
                          disabled={busy}
                          className="text-danger inline-flex items-center gap-1 text-xs"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </TableCard>
      )}
    </div>
  );
}
