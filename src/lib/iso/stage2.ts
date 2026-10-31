/**
 * Pure ISO/IEC 27001 Stage 2 (certification audit) readiness checklist — the
 * higher bar a certification body checks at the Stage 2 audit: the ISMS must be
 * not just documented (Stage 1) but implemented and operating effectively.
 * Gates: Stage 1 complete, Annex A controls implemented, evidence coverage,
 * evidence current, control ownership, and nonconformities closed. Each gate is
 * pass/fail with a deep link. No prisma/next imports → unit-testable.
 */

export type Stage2Status = "pass" | "fail";
export type Stage2Group = "Prerequisite" | "Implementation" | "Effectiveness";

export type Stage2Item = {
  key: string;
  label: string;
  detail: string;
  group: Stage2Group;
  status: Stage2Status;
  fixHref: string;
  fixLabel: string;
};

export type Stage2Input = {
  stage1Ready: boolean;
  stage1Passed: number;
  stage1Total: number;
  /** % of applicable Annex A controls marked implemented. */
  implementedPct: number;
  /** % of applicable controls carrying at least one evidence reference. */
  evidenceCoveragePct: number;
  /** Evidence references expired or expiring within 30 days. */
  staleEvidence: number;
  ownedControls: number;
  applicableControls: number;
  /** Open corrective actions across internal + external findings (clause 10). */
  openNonconformities: number;
  /** Active risks whose residual has not been accepted by a risk owner. */
  risksNeedingAcceptance: number;
  /** At least one active 9.1 measure has a recorded result. */
  monitoringPerformed: boolean;
};

export type Stage2Readiness = {
  items: Stage2Item[];
  passed: number;
  total: number;
  ready: boolean;
  blockers: number;
};

/** Most applicable controls must be operating before the Stage 2 audit. */
export const STAGE2_IMPLEMENTED_THRESHOLD = 90;
/** Auditors sample evidence — coverage must be high before Stage 2. */
export const STAGE2_EVIDENCE_THRESHOLD = 80;

export function stage2Checklist(input: Stage2Input): Stage2Readiness {
  const ownershipComplete =
    input.applicableControls > 0 &&
    input.ownedControls >= input.applicableControls;

  const items: Stage2Item[] = [
    {
      key: "stage1-complete",
      label: "Stage 1 readiness complete",
      detail: input.stage1Ready
        ? "All Stage 1 documentation gates are met."
        : `Stage 1 is ${input.stage1Passed}/${input.stage1Total} — close it before Stage 2.`,
      group: "Prerequisite",
      status: input.stage1Ready ? "pass" : "fail",
      fixHref: "/iso/certification",
      fixLabel: "Stage 1 checklist",
    },
    {
      key: "controls-implemented",
      label: "Annex A controls implemented",
      detail: `${input.implementedPct}% of applicable controls implemented (need ≥ ${STAGE2_IMPLEMENTED_THRESHOLD}%).`,
      group: "Implementation",
      status:
        input.implementedPct >= STAGE2_IMPLEMENTED_THRESHOLD ? "pass" : "fail",
      fixHref: "/iso/soa",
      fixLabel: "Update SoA status",
    },
    {
      key: "evidence-coverage",
      label: "Evidence coverage",
      detail: `${input.evidenceCoveragePct}% of applicable controls carry evidence (need ≥ ${STAGE2_EVIDENCE_THRESHOLD}%).`,
      group: "Implementation",
      status:
        input.evidenceCoveragePct >= STAGE2_EVIDENCE_THRESHOLD
          ? "pass"
          : "fail",
      fixHref: "/iso/evidence",
      fixLabel: "Add evidence",
    },
    {
      key: "evidence-current",
      label: "Evidence current",
      detail:
        input.evidenceCoveragePct === 0
          ? "No evidence has been attached yet — nothing to keep current."
          : input.staleEvidence === 0
            ? "No evidence is expired or expiring."
            : `${input.staleEvidence} evidence reference${input.staleEvidence === 1 ? "" : "s"} expired or expiring.`,
      group: "Implementation",
      // Vacuous truth guard: an empty evidence register is not "current".
      status:
        input.evidenceCoveragePct > 0 && input.staleEvidence === 0
          ? "pass"
          : "fail",
      fixHref: "/iso/evidence",
      fixLabel: "Refresh evidence",
    },
    {
      key: "ownership-complete",
      label: "Control ownership assigned",
      detail: ownershipComplete
        ? "Every applicable control has a named owner."
        : `${input.ownedControls}/${input.applicableControls} applicable controls have an owner.`,
      group: "Implementation",
      status: ownershipComplete ? "pass" : "fail",
      fixHref: "/iso/soa",
      fixLabel: "Assign owners",
    },
    {
      key: "nonconformities-closed",
      label: "Nonconformities closed",
      detail: !input.stage1Ready
        ? "Complete the Stage 1 gates (incl. an internal audit) before nonconformities can be assessed."
        : input.openNonconformities === 0
          ? "No open corrective actions (clause 10)."
          : `${input.openNonconformities} open nonconformit${input.openNonconformities === 1 ? "y" : "ies"} to close.`,
      group: "Effectiveness",
      // Vacuous truth guard: no findings only counts after an audit has run.
      status:
        input.stage1Ready && input.openNonconformities === 0 ? "pass" : "fail",
      fixHref: "/iso/capa",
      fixLabel: "Resolve nonconformities",
    },
    {
      key: "residual-risk-accepted",
      label: "Residual risk accepted",
      detail: !input.stage1Ready
        ? "Complete the Stage 1 risk assessment and treatment first."
        : input.risksNeedingAcceptance === 0
          ? "Risk owners have accepted the residual risk on every active risk."
          : `${input.risksNeedingAcceptance} active risk${input.risksNeedingAcceptance === 1 ? "" : "s"} await risk-owner acceptance of residual risk.`,
      group: "Effectiveness",
      // Vacuous truth guard: nothing is "accepted" until risks exist and are treated.
      status:
        input.stage1Ready && input.risksNeedingAcceptance === 0
          ? "pass"
          : "fail",
      fixHref: "/iso/risks",
      fixLabel: "Accept residual risk",
    },
    {
      key: "monitoring-performed",
      label: "Monitoring & measurement performed",
      detail: input.monitoringPerformed
        ? "Results have been recorded for the monitoring & measurement programme (9.1)."
        : "Record results for at least one measure in the monitoring & measurement programme (clause 9.1).",
      group: "Effectiveness",
      status: input.monitoringPerformed ? "pass" : "fail",
      fixHref: "/iso/monitoring",
      fixLabel: "Record measurements",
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
