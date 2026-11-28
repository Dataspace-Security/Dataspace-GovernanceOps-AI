"use client";

import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { Button, Input, Badge, TableCard } from "@/components/ui";
import { Drawer } from "@/components/Drawer";
import {
  CONTINUITY_PLAN_TYPES,
  CONTINUITY_CRITICALITIES,
  CONTINUITY_CADENCES,
  CONTINUITY_STATUSES,
  planTypeLabel,
} from "@/lib/iso/continuity";
import { csrfHeaders } from "@/lib/csrf";
import { Plus, Trash2, CheckCircle2 } from "lucide-react";

type Plan = {
  id: string;
  name: string;
  planType: string;
  criticality: string;
  description: string;
  rtoHours: number | null;
  rpoHours: number | null;
  strategy: string | null;
  ownerRole: string | null;
  lastTestedAt: string | null;
  testCadence: string;
  controlCodes: string[];
  status: string;
  nextTestDue: string | null;
  testOverdue: boolean;
};

const CRIT_VARIANT: Record<string, "neutral" | "warning" | "danger"> = {
  low: "neutral",
  medium: "neutral",
  high: "warning",
  critical: "danger",
};

const CADENCE_LABEL: Record<string, string> = {
  none: "No schedule",
  quarterly: "Quarterly",
  semiannual: "Semi-annual",
  annual: "Annual",
};

export function IsoContinuityConsole({ plans }: { plans: Plan[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [planType, setPlanType] = useState("ict_service");
  const [criticality, setCriticality] = useState("medium");
  const [rtoHours, setRtoHours] = useState("");
  const [rpoHours, setRpoHours] = useState("");
  const [strategy, setStrategy] = useState("");
  const [ownerRole, setOwnerRole] = useState("");
  const [testCadence, setTestCadence] = useState("annual");
  const [controlCodes, setControlCodes] = useState("");

  async function create() {
    if (!name.trim() || !description.trim()) {
      setError("A name and a short description are both required.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/iso/continuity", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          name,
          description,
          planType,
          criticality,
          rtoHours: rtoHours.trim() ? Number(rtoHours) : null,
          rpoHours: rpoHours.trim() ? Number(rpoHours) : null,
          strategy: strategy || null,
          ownerRole: ownerRole || null,
          testCadence,
          controlCodes: controlCodes
            .split(",")
            .map((c) => c.trim())
            .filter(Boolean),
        }),
      });
      if (!res.ok) {
        const b = await res.json().catch(() => null);
        setError(b?.error ?? "Could not add the plan.");
        return;
      }
      setName("");
      setDescription("");
      setPlanType("ict_service");
      setCriticality("medium");
      setRtoHours("");
      setRpoHours("");
      setStrategy("");
      setOwnerRole("");
      setTestCadence("annual");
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
      const res = await fetch(`/api/iso/continuity/${id}`, {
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
      const res = await fetch(`/api/iso/continuity/${id}`, {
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
          <Plus className="mr-1 h-4 w-4" /> Add plan
        </Button>
      </div>

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        ariaLabel="Add continuity plan"
        title="Add continuity plan"
        subtitle="Annex A 5.29 / 5.30 — a continuity arrangement for a process or ICT service"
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
              {busy ? "Saving…" : "Add plan"}
            </Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium sm:col-span-2">
            Process / ICT service
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Customer-facing API, Payroll run"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium sm:col-span-2">
            Description
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What this covers and the disruption scenarios in scope"
              rows={2}
              className="border-border bg-card rounded-btn mt-1 w-full border px-3 py-2 text-sm"
            />
          </label>
          <label className="text-sm font-medium">
            Type
            <select
              value={planType}
              onChange={(e) => setPlanType(e.target.value)}
              className="border-border bg-card rounded-btn mt-1 block w-full border px-2 py-2 text-sm"
            >
              {CONTINUITY_PLAN_TYPES.map((t) => (
                <option key={t} value={t}>
                  {planTypeLabel(t)}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium">
            Criticality
            <select
              value={criticality}
              onChange={(e) => setCriticality(e.target.value)}
              className="border-border bg-card rounded-btn mt-1 block w-full border px-2 py-2 text-sm capitalize"
            >
              {CONTINUITY_CRITICALITIES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium">
            RTO (hours)
            <Input
              type="number"
              min={0}
              value={rtoHours}
              onChange={(e) => setRtoHours(e.target.value)}
              placeholder="e.g. 4"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium">
            RPO (hours)
            <Input
              type="number"
              min={0}
              value={rpoHours}
              onChange={(e) => setRpoHours(e.target.value)}
              placeholder="e.g. 1"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium sm:col-span-2">
            Continuity / recovery strategy (optional)
            <textarea
              value={strategy}
              onChange={(e) => setStrategy(e.target.value)}
              placeholder="Failover, backups, alternate site, manual workaround…"
              rows={2}
              className="border-border bg-card rounded-btn mt-1 w-full border px-3 py-2 text-sm"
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
            Test cadence
            <select
              value={testCadence}
              onChange={(e) => setTestCadence(e.target.value)}
              className="border-border bg-card rounded-btn mt-1 block w-full border px-2 py-2 text-sm"
            >
              {CONTINUITY_CADENCES.map((t) => (
                <option key={t} value={t}>
                  {CADENCE_LABEL[t] ?? t}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium sm:col-span-2">
            Related Annex A controls (optional, comma-separated)
            <Input
              value={controlCodes}
              onChange={(e) => setControlCodes(e.target.value)}
              placeholder="e.g. 5.29, 5.30, 8.13, 8.14"
              className="mt-1"
            />
          </label>
        </div>
        {error && <p className="text-danger mt-2 text-sm">{error}</p>}
      </Drawer>

      {plans.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          No continuity plans yet. Record the business processes and ICT
          services that must keep running during disruption, set their recovery
          objectives (RTO/RPO) and keep the continuity tests current (Annex A
          5.29 / 5.30).
        </p>
      ) : (
        <TableCard>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-surface-muted/60 border-border text-text-tertiary border-b text-left text-[11px] tracking-wide uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Plan</th>
                  <th className="px-4 py-3 font-semibold">Criticality</th>
                  <th className="px-4 py-3 font-semibold">RTO / RPO</th>
                  <th className="px-4 py-3 font-semibold">Last test (5.30)</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-border divide-y">
                {plans.map((p) => (
                  <tr
                    key={p.id}
                    className="hover:bg-surface-muted/60 align-top transition"
                  >
                    <td className="px-4 py-3">
                      <p className="font-medium">{p.name}</p>
                      <p className="text-muted-foreground text-xs">
                        {planTypeLabel(p.planType)}
                        {p.ownerRole ? ` · ${p.ownerRole}` : ""}
                      </p>
                      <p className="text-muted-foreground mt-1 max-w-xs text-xs">
                        {p.description}
                      </p>
                      {p.controlCodes.length > 0 && (
                        <p className="text-text-tertiary mt-1 text-xs">
                          {p.controlCodes.join(" · ")}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={CRIT_VARIANT[p.criticality] ?? "neutral"}
                        className="capitalize"
                      >
                        {p.criticality}
                      </Badge>
                    </td>
                    <td className="text-muted-foreground px-4 py-3 text-xs tabular-nums">
                      {p.rtoHours != null ? `${p.rtoHours}h` : "—"}
                      {" / "}
                      {p.rpoHours != null ? `${p.rpoHours}h` : "—"}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="text-muted-foreground tabular-nums">
                        {p.lastTestedAt ?? "never tested"}
                      </div>
                      <div className="text-text-tertiary">
                        {CADENCE_LABEL[p.testCadence] ?? p.testCadence}
                      </div>
                      {p.testOverdue && (
                        <span className="text-danger text-xs font-semibold">
                          test overdue
                        </span>
                      )}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => patch(p.id, { markTested: true })}
                        className="text-primary mt-1 inline-flex items-center gap-1 text-xs"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Mark tested
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={p.status}
                        disabled={busy}
                        aria-label="Status"
                        onChange={(e) =>
                          patch(p.id, { status: e.target.value })
                        }
                        className="border-border bg-card rounded-btn border px-2 py-1 text-xs capitalize"
                      >
                        {CONTINUITY_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => remove(p.id)}
                        disabled={busy}
                        className="text-danger inline-flex items-center gap-1 text-xs"
                        aria-label="Delete plan"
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
