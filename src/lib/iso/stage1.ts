/**
 * Pure ISO/IEC 27001 Stage 1 (documentation) readiness checklist — the concrete
 * gates a certification body's Stage 1 review checks before you can proceed to
 * the Stage 2 audit: scope, risk assessment + treatment, a complete SoA, the
 * mandatory management-system clauses (4–10), an internal audit and a management
 * review. Each gate is pass/fail with a deep link to where it's fixed. No
 * prisma/next imports → unit-testable + client-importable.
 */

export type Stage1Status = "pass" | "fail";
export type Stage1Group = "Documentation" | "Operation";

export type Stage1Item = {
  key: string;
  label: string;
  detail: string;
  group: Stage1Group;
  status: Stage1Status;
  fixHref: string;
  fixLabel: string;
};

export type Stage1Input = {
  scopeSet: boolean;
  riskCount: number;
  /** Open mitigate-risks with no control mapped (treatment gap). */
  untreatedRisks: number;
  soaApplicable: number;
  /** % of applicable controls with a justification (100 = complete). */
  soaCompletenessPct: number;
  unjustifiedExclusions: number;
  /** Conformance % of management-system clauses 4–10. */
  clausePct: number;
  /** At least one measurable information security objective exists (6.2). */
  securityObjectivesSet: boolean;
  internalAuditDone: boolean;
  managementReviewDone: boolean;
};

export type Stage1Readiness = {
  items: Stage1Item[];
  passed: number;
  total: number;
  /** True only when every gate passes. */
  ready: boolean;
  /** Number of failing gates. */
  blockers: number;
};

/** Clauses 4–10 must be substantially documented before a Stage 1 review. */
export const STAGE1_CLAUSE_THRESHOLD = 90;

export function stage1Checklist(input: Stage1Input): Stage1Readiness {
  const items: Stage1Item[] = [
    {
      key: "scope",
      label: "ISMS scope defined",
      detail: input.scopeSet
        ? "Scope statement, boundaries and interested parties recorded."
        : "Define the ISMS scope, boundaries and interested parties.",
      group: "Documentation",
      status: input.scopeSet ? "pass" : "fail",
      fixHref: "/iso/scope",
      fixLabel: "Set scope",
    },
    {
      key: "risk-assessment",
      label: "Risk assessment performed",
      detail:
        input.riskCount > 0
          ? `${input.riskCount} risk${input.riskCount === 1 ? "" : "s"} identified and scored.`
          : "Identify and score information-security risks.",
      group: "Documentation",
      status: input.riskCount > 0 ? "pass" : "fail",
      fixHref: "/iso/risks",
      fixLabel: "Open risk register",
    },
    {
      key: "soa-complete",
      label: "Statement of Applicability complete",
      detail:
        input.soaApplicable > 0 && input.soaCompletenessPct >= 100
          ? "Every applicable Annex A control is justified."
          : `SoA ${input.soaCompletenessPct}% complete — justify every applicable control.`,
      group: "Documentation",
      status:
        input.soaApplicable > 0 && input.soaCompletenessPct >= 100
          ? "pass"
          : "fail",
      fixHref: "/iso/soa",
      fixLabel: "Complete SoA",
    },
    {
      key: "exclusions-justified",
      label: "Exclusions justified",
      detail:
        input.soaApplicable === 0
          ? "Author the Statement of Applicability first — nothing has been scoped yet."
          : input.unjustifiedExclusions === 0
            ? "Every excluded control has a documented justification."
            : `${input.unjustifiedExclusions} excluded control${input.unjustifiedExclusions === 1 ? "" : "s"} need a justification.`,
      group: "Documentation",
      // Vacuous truth guard: no SoA means nothing has been justified yet.
      status:
        input.soaApplicable > 0 && input.unjustifiedExclusions === 0
          ? "pass"
          : "fail",
      fixHref: "/iso/soa",
      fixLabel: "Justify exclusions",
    },
    {
      key: "clauses-documented",
      label: "Management-system clauses documented",
      detail: `Clauses 4–10 conformance at ${input.clausePct}% (need ≥ ${STAGE1_CLAUSE_THRESHOLD}%).`,
      group: "Documentation",
      status: input.clausePct >= STAGE1_CLAUSE_THRESHOLD ? "pass" : "fail",
      fixHref: "/iso/assessment",
      fixLabel: "Answer clauses",
    },
    {
      key: "security-objectives",
      label: "Security objectives set",
      detail: input.securityObjectivesSet
        ? "At least one measurable information security objective is set (6.2)."
        : "Set a measurable information security objective (clause 6.2).",
      group: "Documentation",
      status: input.securityObjectivesSet ? "pass" : "fail",
      fixHref: "/iso/objectives",
      fixLabel: "Set objectives",
    },
    {
      key: "risk-treatment",
      label: "Risk treatment complete",
      detail:
        input.riskCount === 0
          ? "Assess and treat at least one risk first — there is nothing to treat yet."
          : input.untreatedRisks === 0
            ? "Every mitigate-risk maps to at least one control."
            : `${input.untreatedRisks} mitigate-risk${input.untreatedRisks === 1 ? "" : "s"} without a control.`,
      group: "Operation",
      // Vacuous truth guard: no risks means no treatment has happened.
      status:
        input.riskCount > 0 && input.untreatedRisks === 0 ? "pass" : "fail",
      fixHref: "/iso/traceability",
      fixLabel: "Review traceability",
    },
    {
      key: "internal-audit",
      label: "Internal audit conducted",
      detail: input.internalAuditDone
        ? "At least one internal audit has been completed (9.2)."
        : "Run and close at least one internal audit (clause 9.2).",
      group: "Operation",
      status: input.internalAuditDone ? "pass" : "fail",
      fixHref: "/iso/internal-audit",
      fixLabel: "Plan internal audit",
    },
    {
      key: "management-review",
      label: "Management review held",
      detail: input.managementReviewDone
        ? "A management review has been recorded (9.3)."
        : "Hold and record a management review (clause 9.3).",
      group: "Operation",
      status: input.managementReviewDone ? "pass" : "fail",
      fixHref: "/iso/management-review",
      fixLabel: "Record review",
    },
  ];

  const passed = items.filter((i) => i.status === "pass").length;
  const total = items.length;
  return {
    items,
    passed,
    total,
    ready: passed === total,
    blockers: total - passed,
  };
}
