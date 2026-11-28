"use client";

import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { Button, Input, Badge, TableCard } from "@/components/ui";
import { Sparkline } from "@/components/ui-kit";
import { Drawer } from "@/components/Drawer";
import {
  ISO_MEASURE_CADENCES,
  ISO_MEASURE_STATUSES,
  measurementTrend,
  type MeasurementFreshness,
} from "@/lib/iso/monitoring";
import { csrfHeaders } from "@/lib/csrf";
import {
  Plus,
  Trash2,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
} from "lucide-react";

type Measure = {
  id: string;
  name: string;
  method: string | null;
  cadence: string;
  monitorRole: string | null;
  analysisCadence: string | null;
  analysisRole: string | null;
  target: string | null;
  lastResult: string | null;
  lastMeasuredAt: string | null;
  controlCodes: string[];
  status: string;
  freshness: MeasurementFreshness | null;
  history: { value: string; measuredAt: string }[];
};

const FRESHNESS: Record<
  MeasurementFreshness,
  { label: string; variant: "neutral" | "warning" | "danger" }
> = {
  current: { label: "Current", variant: "neutral" },
  overdue: { label: "Overdue", variant: "danger" },
  never: { label: "Not measured", variant: "warning" },
};

export function IsoMonitoringConsole({ measures }: { measures: Measure[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [method, setMethod] = useState("");
  const [cadence, setCadence] = useState("monthly");
  const [monitorRole, setMonitorRole] = useState("");
  const [analysisCadence, setAnalysisCadence] = useState("");
  const [analysisRole, setAnalysisRole] = useState("");
  const [target, setTarget] = useState("");
  const [controlCodes, setControlCodes] = useState("");

  async function create() {
    if (!name.trim()) {
      setError("A measure name is required.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/iso/measures", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          name,
          method: method || null,
          cadence,
          monitorRole: monitorRole || null,
          analysisCadence: analysisCadence || null,
          analysisRole: analysisRole || null,
          target: target || null,
          controlCodes: controlCodes
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });
      if (!res.ok) {
        const b = await res.json().catch(() => null);
        setError(b?.error ?? "Could not add the measure.");
        return;
      }
      setName("");
      setMethod("");
      setCadence("monthly");
      setMonitorRole("");
      setAnalysisCadence("");
      setAnalysisRole("");
      setTarget("");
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
      const res = await fetch(`/api/iso/measures/${id}`, {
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
      const res = await fetch(`/api/iso/measures/${id}`, {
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

  const cadenceSelect = (
    value: string,
    set: (v: string) => void,
    allowBlank = false,
  ) => (
    <select
      value={value}
      onChange={(e) => set(e.target.value)}
      className="border-border bg-card rounded-btn mt-1 block w-full border px-2 py-2 text-sm capitalize"
    >
      {allowBlank && <option value="">—</option>}
      {ISO_MEASURE_CADENCES.map((c) => (
        <option key={c} value={c}>
          {c}
        </option>
      ))}
    </select>
  );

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
          <Plus className="mr-1 h-4 w-4" /> Add measure
        </Button>
      </div>

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        ariaLabel="Add measure"
        title="Add measure"
        subtitle="Clause 9.1 — define what the ISMS monitors and measures"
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
              {busy ? "Saving…" : "Add measure"}
            </Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium sm:col-span-2">
            Measure (what is monitored / measured)
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. % of unauthorised changes in production"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium sm:col-span-2">
            Method (how it is measured)
            <Input
              value={method}
              onChange={(e) => setMethod(e.target.value)}
              placeholder="e.g. Sample 20 change records, count those without approval"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium">
            Measured (cadence)
            {cadenceSelect(cadence, setCadence)}
          </label>
          <label className="text-sm font-medium">
            Monitored by (role)
            <Input
              value={monitorRole}
              onChange={(e) => setMonitorRole(e.target.value)}
              placeholder="e.g. SecOps lead"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium">
            Analysed (cadence)
            {cadenceSelect(analysisCadence, setAnalysisCadence, true)}
          </label>
          <label className="text-sm font-medium">
            Analysed by (role)
            <Input
              value={analysisRole}
              onChange={(e) => setAnalysisRole(e.target.value)}
              placeholder="e.g. CISO"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium">
            Target / threshold
            <Input
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              placeholder="e.g. < 2%"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium">
            Annex A controls (comma-separated)
            <Input
              value={controlCodes}
              onChange={(e) => setControlCodes(e.target.value)}
              placeholder="A.8.32, A.8.9"
              className="mt-1"
            />
          </label>
        </div>
        {error && <p className="text-danger mt-2 text-sm">{error}</p>}
      </Drawer>

      {measures.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          No measures yet. Define what your ISMS monitors and measures (clause
          9.1).
        </p>
      ) : (
        <TableCard>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-surface-muted/60 border-border text-text-tertiary border-b text-left text-[11px] tracking-wide uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Measure</th>
                  <th className="px-4 py-3 font-semibold">Cadence</th>
                  <th className="px-4 py-3 font-semibold">Responsibility</th>
                  <th className="px-4 py-3 font-semibold">Target</th>
                  <th className="px-4 py-3 font-semibold">Latest result</th>
                  <th className="px-4 py-3 font-semibold">Trend</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-border divide-y">
                {measures.map((m) => {
                  const fresh = m.freshness;
                  return (
                    <tr
                      key={m.id}
                      className="hover:bg-surface-muted/60 transition"
                    >
                      <td className="px-4 py-3">
                        <p className="font-medium">{m.name}</p>
                        {m.method && (
                          <p className="text-muted-foreground text-xs">
                            {m.method}
                          </p>
                        )}
                        {m.controlCodes.length > 0 && (
                          <p className="text-muted-foreground font-mono text-xs">
                            {m.controlCodes.join(", ")}
                          </p>
                        )}
                      </td>
                      <td className="text-muted-foreground px-4 py-3 text-xs capitalize">
                        {m.cadence}
                        {m.analysisCadence && (
                          <span className="block">
                            analysed {m.analysisCadence}
                          </span>
                        )}
                      </td>
                      <td className="text-muted-foreground px-4 py-3 text-xs">
                        {m.monitorRole ?? "—"}
                        {m.analysisRole && (
                          <span className="block">→ {m.analysisRole}</span>
                        )}
                      </td>
                      <td className="text-muted-foreground px-4 py-3 text-xs">
                        {m.target ?? "—"}
                      </td>
                      <td className="px-4 py-3">
                        <Input
                          defaultValue={m.lastResult ?? ""}
                          aria-label="Latest result"
                          disabled={busy}
                          placeholder="record…"
                          onBlur={(e) => {
                            const v = e.target.value.trim();
                            if (v !== (m.lastResult ?? "")) {
                              patch(m.id, { lastResult: v === "" ? null : v });
                            }
                          }}
                          className="w-28"
                        />
                        {fresh && (
                          <div className="mt-1 flex items-center gap-1">
                            <Badge variant={FRESHNESS[fresh].variant}>
                              {FRESHNESS[fresh].label}
                            </Badge>
                            {m.lastMeasuredAt && (
                              <span className="text-text-tertiary text-xs tabular-nums">
                                {m.lastMeasuredAt}
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <TrendCell history={m.history} />
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={m.status}
                          disabled={busy}
                          aria-label="Status"
                          onChange={(e) =>
                            patch(m.id, { status: e.target.value })
                          }
                          className="border-border bg-card rounded-btn border px-2 py-1 text-xs capitalize"
                        >
                          {ISO_MEASURE_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => remove(m.id)}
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

/**
 * Effectiveness trend (clause 9.1): a sparkline over the numeric reading history
 * plus a direction arrow and reading count. Direction is informational only
 * (whether the metric is "good" depends on the target), so it uses a neutral
 * accent rather than red/green.
 */
function TrendCell({ history }: { history: { value: string }[] }) {
  const t = measurementTrend(history);
  if (t.values.length < 2) {
    return (
      <span className="text-text-tertiary text-xs">
        {t.count === 1
          ? "1 reading"
          : t.count === 0
            ? "—"
            : `${t.count} readings`}
      </span>
    );
  }
  const Arrow =
    t.direction === "up"
      ? ArrowUpRight
      : t.direction === "down"
        ? ArrowDownRight
        : Minus;
  return (
    <div className="flex items-center gap-2">
      <Sparkline values={t.values} width={64} height={20} className="w-16" />
      <span className="text-text-tertiary inline-flex items-center gap-0.5 text-xs tabular-nums">
        <Arrow className="h-3.5 w-3.5" /> {t.count}
      </span>
    </div>
  );
}
