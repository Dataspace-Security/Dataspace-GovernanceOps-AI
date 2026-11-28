"use client";

import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { Button, Badge } from "@/components/ui";
import { Drawer } from "@/components/Drawer";
import { CalendarRange } from "lucide-react";
import { csrfHeaders } from "@/lib/csrf";

type AuditPriority = "high" | "medium" | "low";

type PlannedAudit = {
  area: string;
  title: string;
  scope: string;
  criteria: string;
  focusRationale: string;
  targetMonth: number;
  priority: AuditPriority;
};

type Plan = { year: number; objective: string; audits: PlannedAudit[] };

const PRIORITY_VARIANT: Record<
  AuditPriority,
  "neutral" | "warning" | "danger"
> = {
  low: "neutral",
  medium: "warning",
  high: "danger",
};

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const pad2 = (n: number) => String(n).padStart(2, "0");

export function IsoAuditPlanPanel() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ai, setAi] = useState(false);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setOpen(true);
    setLoading(true);
    setError(null);
    setPlan(null);
    try {
      const res = await fetch("/api/iso/audit-plan", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ action: "generate" }),
      });
      const b = await res.json().catch(() => null);
      if (!res.ok) {
        setError(b?.error ?? "Could not generate the programme.");
        return;
      }
      const p = b.plan as Plan;
      setPlan(p);
      setAi(Boolean(b.ai));
      setPicked(new Set(p.audits.map((_, i) => i))); // default: all selected
    } catch {
      setError("Could not generate the programme.");
    } finally {
      setLoading(false);
    }
  }

  function toggle(i: number) {
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  }

  async function addSelected() {
    if (!plan) return;
    const chosen = plan.audits.filter((_, i) => picked.has(i));
    if (chosen.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/iso/audit-plan", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          action: "accept",
          year: plan.year,
          audits: chosen.map((a) => ({
            title: a.title,
            scope: a.scope,
            criteria: a.criteria,
            scheduledDate: `${plan.year}-${pad2(a.targetMonth)}-15`,
          })),
        }),
      });
      if (!res.ok) {
        const b = await res.json().catch(() => null);
        setError(b?.error ?? "Could not add the planned audits.");
        return;
      }
      setOpen(false);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button size="sm" variant="secondary" onClick={load}>
        <CalendarRange className="mr-1 h-4 w-4" /> AI audit plan
      </Button>

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        ariaLabel="AI internal-audit programme"
        title="Plan the internal-audit programme"
        subtitle="Clause 9.2.2 — a risk-prioritised annual programme drafted from your current conformance and control coverage. Review and add the audits to your programme."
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
            <Button
              size="sm"
              onClick={addSelected}
              disabled={busy || picked.size === 0}
            >
              {busy ? "Adding…" : `Add to programme (${picked.size})`}
            </Button>
          </>
        }
      >
        {loading ? (
          <p className="text-muted-foreground text-sm">Drafting programme…</p>
        ) : !plan ? (
          <p className="text-muted-foreground text-sm">No programme drafted.</p>
        ) : (
          <div>
            <div className="mb-3 flex items-center gap-2">
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                  ai
                    ? "bg-accent text-accent-foreground"
                    : "bg-surface-muted text-muted-foreground border-border border"
                }`}
              >
                {ai ? "Drafted by AI" : "Rule-based"}
              </span>
              <span className="text-muted-foreground text-xs">
                Programme {plan.year} · {plan.audits.length} audits
              </span>
            </div>

            <p className="text-muted-foreground bg-surface-muted rounded-card mb-3 p-3 text-xs">
              {plan.objective}
            </p>

            <ul className="flex flex-col gap-2">
              {plan.audits.map((a, i) => (
                <li
                  key={a.area}
                  className={`rounded-card border p-3 ${
                    picked.has(i) ? "border-primary" : "border-border"
                  }`}
                >
                  <label className="flex cursor-pointer items-start gap-3">
                    <input
                      type="checkbox"
                      checked={picked.has(i)}
                      onChange={() => toggle(i)}
                      className="mt-1 h-4 w-4 shrink-0"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start justify-between gap-2">
                        <span className="text-sm font-medium">{a.title}</span>
                        <Badge
                          variant={PRIORITY_VARIANT[a.priority]}
                          className="shrink-0"
                        >
                          {a.priority}
                        </Badge>
                      </span>
                      <span className="text-muted-foreground mt-0.5 block text-xs">
                        Scheduled {MONTHS[a.targetMonth - 1]} {plan.year}
                      </span>
                      <span className="text-muted-foreground mt-1 block text-xs">
                        {a.focusRationale}
                      </span>
                      <span className="text-muted-foreground mt-1 block text-xs">
                        <span className="font-medium">Scope:</span> {a.scope}
                      </span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            <p className="text-muted-foreground mt-3 text-xs">
              AI drafts are a starting point — review scope, auditor
              independence and dates before the programme is approved.
            </p>
          </div>
        )}
        {error && <p className="text-danger mt-3 text-sm">{error}</p>}
      </Drawer>
    </>
  );
}
