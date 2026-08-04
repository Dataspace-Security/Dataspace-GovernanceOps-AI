"use client";

import { useState } from "react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui";
import { Sparkles, ArrowRight, Clock, Check } from "lucide-react";
import { csrfHeaders } from "@/lib/csrf";

type PlanAction = { label: string; fixHref: string; fixLabel: string };
type PlanPhase = {
  key: string;
  title: string;
  objective: string;
  targetDays: number;
  status: "done" | "current" | "upcoming";
  actions: PlanAction[];
};
type CertPlan = {
  summary: string;
  totalDays: number;
  currentPhaseKey: string | null;
  phases: PlanPhase[];
};

const STATUS_CHIP: Record<PlanPhase["status"], string> = {
  done: "bg-success-bg text-success",
  current: "bg-accent text-accent-foreground",
  upcoming: "bg-surface-muted text-muted-foreground",
};
const STATUS_LABEL: Record<PlanPhase["status"], string> = {
  done: "Done",
  current: "In progress",
  upcoming: "Upcoming",
};

export function IsoCertPlanPanel() {
  const [plan, setPlan] = useState<CertPlan | null>(null);
  const [ai, setAi] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function generate() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/iso/cert-plan", {
        method: "POST",
        headers: csrfHeaders(),
        credentials: "include",
      });
      if (!res.ok) {
        setError("Could not draft the plan. Please try again.");
        return;
      }
      const body = await res.json();
      setPlan(body.plan as CertPlan);
      setAi(Boolean(body.ai));
    } catch {
      setError("Could not draft the plan. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-card border-border bg-card mt-6 border p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="bg-accent text-accent-foreground grid h-9 w-9 shrink-0 place-items-center rounded-full">
            <Sparkles className="h-[18px] w-[18px]" />
          </span>
          <div>
            <div className="font-semibold">Path to certified — AI plan</div>
            <p className="text-muted-foreground text-sm">
              Generate a sequenced, prioritised plan from your live ISMS state —
              the outstanding gates, in the order to close them.
            </p>
          </div>
        </div>
        <Button size="sm" onClick={generate} disabled={busy}>
          {busy ? "Drafting…" : plan ? "Regenerate" : "Generate plan"}
        </Button>
      </div>

      {error && <p className="text-danger mt-3 text-sm">{error}</p>}

      {plan && (
        <div className="mt-4">
          <div className="rounded-btn bg-surface-muted flex items-start gap-2 p-3 text-sm">
            <p className="flex-1">{plan.summary}</p>
            <span
              className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                ai
                  ? "bg-accent text-accent-foreground"
                  : "bg-surface-muted text-muted-foreground border-border border"
              }`}
              title={
                ai
                  ? "Drafted with AI, grounded in your ISMS figures"
                  : "Deterministic plan (no AI key configured)"
              }
            >
              {ai ? "AI" : "Rule-based"}
            </span>
          </div>

          <ol className="mt-4 flex flex-col gap-3">
            {plan.phases.map((p, idx) => (
              <li
                key={p.key}
                className={`rounded-card border p-4 ${
                  p.status === "current" ? "border-primary" : "border-border"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-semibold ${
                      p.status === "done"
                        ? "bg-success/15 text-success"
                        : p.status === "current"
                          ? "bg-primary text-white"
                          : "bg-surface-muted text-muted-foreground"
                    }`}
                  >
                    {p.status === "done" ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      idx + 1
                    )}
                  </span>
                  <span className="min-w-0 flex-1 font-semibold">
                    {p.title}
                  </span>
                  <span className="text-muted-foreground inline-flex shrink-0 items-center gap-1 text-xs">
                    <Clock className="h-3.5 w-3.5" /> ~{p.targetDays}d
                  </span>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${STATUS_CHIP[p.status]}`}
                  >
                    {STATUS_LABEL[p.status]}
                  </span>
                </div>

                <p className="text-muted-foreground mt-2 text-sm">
                  {p.objective}
                </p>

                {p.actions.length > 0 && (
                  <ul className="mt-3 flex flex-col gap-2">
                    {p.actions.map((a, i) => (
                      <li key={i} className="flex items-center gap-2.5 text-sm">
                        <ArrowRight className="text-text-tertiary h-4 w-4 shrink-0" />
                        <span className="min-w-0 flex-1">{a.label}</span>
                        <Link href={a.fixHref} className="shrink-0">
                          <Button size="sm" variant="secondary">
                            {a.fixLabel}
                          </Button>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
