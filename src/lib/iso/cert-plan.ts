/**
 * Pure "Path to certified" planner for ISO/IEC 27001. Turns the live ISMS state
 * (Stage 1 + Stage 2 readiness gates, the certification lifecycle stage and the
 * readiness forecast) into an ordered, actionable certification plan: phases,
 * each with a target window, a status and the concrete next actions (drawn from
 * the failing readiness gates, so every action deep-links to where it is fixed).
 *
 * No prisma/next/AI imports → unit-testable. The AI layer (lib/iso/ai.ts
 * draftCertificationPlan) only rewrites the prose `summary`/`objective` fields
 * grounded in these same actions + figures; the structure, ordering, action
 * list and day windows are ALWAYS deterministic, so the plan can never claim a
 * gate is met that the ISMS didn't actually pass.
 */

export type PlanGate = {
  key: string;
  label: string;
  status: "pass" | "fail";
  fixHref: string;
  fixLabel: string;
};

export type PlanStage = {
  ready: boolean;
  passed: number;
  total: number;
  items: PlanGate[];
};

export type CertPlanInput = {
  readinessOverall: number;
  readinessBand: string;
  certStage: string;
  certified: boolean;
  forecast: { certDays: number; stage1Days: number; stage2Days: number };
  stage1: PlanStage;
  stage2: PlanStage;
  certBody: string | null;
  nextAuditDate: string | null;
};

export type PlanAction = {
  label: string;
  fixHref: string;
  fixLabel: string;
};

export type PlanPhaseStatus = "done" | "current" | "upcoming";

export type PlanPhase = {
  key: string;
  title: string;
  /** One-line objective (AI-rewritable; deterministic default supplied). */
  objective: string;
  /** Indicative window for the phase, in days (deterministic). */
  targetDays: number;
  status: PlanPhaseStatus;
  /** Concrete next actions — the failing gates, each deep-linked to its fix. */
  actions: PlanAction[];
};

export type CertPlan = {
  /** Executive one-paragraph summary (AI-rewritable; deterministic default). */
  summary: string;
  /** Total indicative time-to-certified, in days (deterministic). */
  totalDays: number;
  /** The phase the org is currently working (null once certified+maintaining). */
  currentPhaseKey: string | null;
  phases: PlanPhase[];
};

const failingActions = (s: PlanStage): PlanAction[] =>
  s.items
    .filter((i) => i.status === "fail")
    .map((i) => ({
      label: i.label,
      fixHref: i.fixHref,
      fixLabel: i.fixLabel,
    }));

/**
 * Deterministic certification plan. Four phases: Stage 1 documentation, Stage 2
 * effectiveness, the certification audit, then surveillance & recertification.
 */
export function certificationPlanFallback(i: CertPlanInput): CertPlan {
  const certified = i.certified;
  const s1ready = i.stage1.ready;
  const s2ready = i.stage2.ready;

  // Phase status machine — mirrors the certification-page stepper.
  const stage1Status: PlanPhaseStatus =
    certified || s1ready ? "done" : "current";
  const stage2Status: PlanPhaseStatus = certified
    ? "done"
    : s1ready
      ? s2ready
        ? "done"
        : "current"
      : "upcoming";
  const auditStatus: PlanPhaseStatus = certified
    ? "done"
    : s1ready && s2ready
      ? "current"
      : "upcoming";
  const surveillanceStatus: PlanPhaseStatus = certified
    ? "current"
    : "upcoming";

  const s1Actions = failingActions(i.stage1);
  const s2Actions = failingActions(i.stage2);

  const auditActions: PlanAction[] = [];
  if (!certified) {
    if (!(i.certBody ?? "").trim()) {
      auditActions.push({
        label:
          "Select an accredited certification body and record the engagement",
        fixHref: "/iso/certification",
        fixLabel: "Add certification body",
      });
    }
    auditActions.push(
      {
        label: "Complete the Stage 1 (documentation) certification audit",
        fixHref: "/iso/certification",
        fixLabel: "Track audit",
      },
      {
        label:
          "Complete the Stage 2 (effectiveness) audit and clear any nonconformities",
        fixHref: "/iso/capa",
        fixLabel: "Open nonconformities",
      },
    );
  }

  const surveillanceActions: PlanAction[] = [
    {
      label: "Run annual surveillance audits to maintain the certificate",
      fixHref: "/iso/calendar",
      fixLabel: "Open calendar",
    },
    {
      label: "Plan full recertification before the 3-year certificate expiry",
      fixHref: "/iso/certification",
      fixLabel: "Certification",
    },
  ];

  const phases: PlanPhase[] = [
    {
      key: "stage1",
      title: "Stage 1 — documentation readiness",
      objective: s1ready
        ? "Documentation gates are met; the ISMS is ready for the Stage 1 audit."
        : `Close the ${s1Actions.length} remaining documentation gate${
            s1Actions.length === 1 ? "" : "s"
          } so the ISMS is audit-ready (${i.stage1.passed}/${i.stage1.total} met).`,
      targetDays: i.forecast.stage1Days,
      status: stage1Status,
      actions: s1Actions,
    },
    {
      key: "stage2",
      title: "Stage 2 — effectiveness readiness",
      objective: s2ready
        ? "Implementation gates are met; controls are operating with evidence."
        : `Operate the controls and close the ${s2Actions.length} remaining effectiveness gate${
            s2Actions.length === 1 ? "" : "s"
          } (${i.stage2.passed}/${i.stage2.total} met).`,
      targetDays: i.forecast.stage2Days,
      status: stage2Status,
      actions: s2Actions,
    },
    {
      key: "audit",
      title: "Certification audit",
      objective: certified
        ? "Certification achieved."
        : "Engage an accredited certification body and pass the Stage 1 and Stage 2 audits.",
      targetDays: i.forecast.certDays,
      status: auditStatus,
      actions: auditActions,
    },
    {
      key: "surveillance",
      title: "Surveillance & recertification",
      objective: certified
        ? "Maintain the ISMS through annual surveillance and recertify every three years."
        : "Once certified, maintain the ISMS through annual surveillance audits and recertify every three years.",
      targetDays: 365,
      status: surveillanceStatus,
      actions: surveillanceActions,
    },
  ];

  const currentPhaseKey =
    phases.find((p) => p.status === "current")?.key ?? null;

  const summary = certified
    ? `Certified. Readiness is ${i.readinessOverall}% (${i.readinessBand}). Focus shifts to maintaining the ISMS: annual surveillance audits${
        i.nextAuditDate ? ` (next ${i.nextAuditDate})` : ""
      } and full recertification every three years.`
    : `Readiness is ${i.readinessOverall}% (${i.readinessBand}); target certified in about ${i.forecast.certDays} days. ${
        s1Actions.length + s2Actions.length === 0
          ? "All readiness gates are met — engage a certification body to begin the audit."
          : `Priority: close ${s1Actions.length} Stage 1 and ${s2Actions.length} Stage 2 gate(s), then book the certification audit.`
      }`;

  return {
    summary,
    totalDays: i.forecast.certDays,
    currentPhaseKey,
    phases,
  };
}
