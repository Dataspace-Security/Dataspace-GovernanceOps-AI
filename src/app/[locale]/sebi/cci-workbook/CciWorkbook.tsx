"use client";

import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { KPICard, StatusChip } from "@/components/ui";
import { computeCciFromMeasures, cciBand } from "@/lib/sebi/cci";
import { csrfHeaders } from "@/lib/csrf";

export type WorkbookParam = {
  sNo: number;
  measureId: string;
  goal: string;
  measureType: string;
  target: number;
  weightage: number;
};

export function CciWorkbook({
  params,
  initial,
}: {
  params: WorkbookParam[];
  initial: Record<string, number>;
}) {
  // Keep raw input strings so the field can be blank ("not measured").
  const [values, setValues] = useState<Record<string, string>>(() => {
    const v: Record<string, string> = {};
    for (const p of params) {
      v[p.measureId] =
        initial[p.measureId] !== undefined ? String(initial[p.measureId]) : "";
    }
    return v;
  });
  const [saving, setSaving] = useState<string | null>(null);

  const result = useMemo(() => {
    const measured = new Map<string, number | null>();
    for (const p of params) {
      const raw = values[p.measureId];
      const n = raw === "" ? null : Number(raw);
      measured.set(p.measureId, n != null && Number.isFinite(n) ? n : null);
    }
    return computeCciFromMeasures(measured);
  }, [params, values]);

  const band = cciBand(result.index);

  async function save(measureId: string, raw: string) {
    const measuredPercent = raw.trim() === "" ? null : Number(raw);
    if (
      measuredPercent !== null &&
      (!Number.isFinite(measuredPercent) || measuredPercent < 0)
    ) {
      toast.error("Enter a non-negative number");
      return;
    }
    setSaving(measureId);
    try {
      const res = await fetch("/api/sebi/cci-workbook", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ measureId, measuredPercent }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Failed");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setSaving(null);
    }
  }

  const inputCls =
    "border-border focus:ring-primary/30 w-24 rounded-md border px-2 py-1 text-sm focus:ring-2 focus:outline-none";

  return (
    <div className="mt-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Annexure-K is a fixed 100-point index: the filing value only exists
            once every parameter is measured. Until then show the normalised
            figure as an indicative estimate, never as a band. */}
        <KPICard
          label={
            result.complete
              ? `CCI filing value · ${band.label}`
              : result.scored === 0
                ? "CCI filing value"
                : "Indicative CCI (measured parameters only)"
          }
          value={
            result.complete
              ? result.filingIndex
              : result.scored === 0
                ? "Not computed"
                : `~${result.index}`
          }
          variant={
            result.complete
              ? result.filingIndex >= 60
                ? "success"
                : "danger"
              : "default"
          }
        />
        <KPICard
          label="Filing value so far (unmeasured = 0)"
          value={result.scored === 0 ? "—" : result.filingIndex}
        />
        <KPICard label="Parameters measured" value={`${result.scored}/23`} />
        <KPICard label="Weightage covered" value={`${result.weightBasis}%`} />
      </div>

      <div className="mt-6 overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="text-text-tertiary border-border border-b text-left text-xs">
              <th className="py-2 pr-3 font-medium">#</th>
              <th className="py-2 pr-3 font-medium">Measure</th>
              <th className="py-2 pr-3 font-medium">Goal</th>
              <th className="py-2 pr-3 font-medium">Type</th>
              <th className="py-2 pr-3 font-medium">Target</th>
              <th className="py-2 pr-3 font-medium">Weight</th>
              <th className="py-2 pr-3 font-medium">Measured</th>
            </tr>
          </thead>
          <tbody>
            {params.map((p) => (
              <tr
                key={p.measureId}
                className="border-border/60 border-b align-top"
              >
                <td className="text-text-tertiary py-3 pr-3">{p.sNo}</td>
                <td className="py-3 pr-3 font-medium">{p.measureId}</td>
                <td className="text-muted-foreground max-w-sm py-3 pr-3 text-xs">
                  {p.goal}
                </td>
                <td className="text-muted-foreground py-3 pr-3 text-xs whitespace-nowrap">
                  {p.measureType}
                </td>
                <td className="text-muted-foreground py-3 pr-3 tabular-nums">
                  {p.target}
                  {p.target === 0 ? " (lower better)" : "%"}
                </td>
                <td className="text-muted-foreground py-3 pr-3 tabular-nums">
                  {p.weightage}%
                </td>
                <td className="py-3 pr-3">
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      value={values[p.measureId] ?? ""}
                      onChange={(e) =>
                        setValues((v) => ({
                          ...v,
                          [p.measureId]: e.target.value,
                        }))
                      }
                      onBlur={(e) => save(p.measureId, e.target.value)}
                      className={inputCls}
                      placeholder="—"
                    />
                    {saving === p.measureId && (
                      <StatusChip tone="idle">…</StatusChip>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-text-tertiary mt-3 text-xs">
        Values save automatically when you leave a field. Leave a field blank to
        mark a parameter as not yet measured (excluded from the index).
      </p>
    </div>
  );
}
