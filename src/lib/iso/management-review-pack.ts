// Pure builder for the ISO/IEC 27001 clause 9.3 Management Review input pack —
// turns an ISMS metrics snapshot into the nine required review inputs, each with
// a factual narrative grounded ONLY in the figures. Used as the deterministic
// fallback and as the grounding for the AI draft. No prisma/next imports.

import { MR_INPUTS, type MrInputKey } from "./review";

export type ManagementReviewSnapshot = {
  readinessOverall: number;
  readinessBand: string;
  stage1Passed: number;
  stage1Total: number;
  stage1Ready: boolean;
  stage2Passed: number;
  stage2Total: number;
  stage2Ready: boolean;
  soaCompletenessPct: number;
  implementedPct: number;
  clausePct: number;
  riskOpen: number;
  untreatedRisks: number;
  riskTreatmentCoveragePct: number;
  controlsWithoutRisk: number;
  openNonconformities: number;
  openMajorNonconformities: number;
  auditsClosed: number;
  auditsOpen: number;
  openFindings: number;
  reviewsHeld: number;
  openReviewActions: number;
  evidencePct: number;
  staleEvidence: number;
  ownedControls: number;
  evidenceApplicable: number;
  obligationsOverdue: number;
  obligationsDue: number;
  /** Information security objectives (clause 6.2) — for the 9.3 d.4 input. */
  objectivesActive: number;
  objectivesMeasurable: number;
  objectivesAchieved: number;
  objectivesAvgProgressPct: number;
  objectivesOverdue: number;
  /** Monitoring & measurement programme (clause 9.1) — for the 9.3 d.2 input. */
  measuresActive: number;
  measuresWithResult: number;
  measuresCurrentPct: number;
  measuresOverdue: number;
};

export type MrInputSection = {
  key: MrInputKey;
  label: string;
  narrative: string;
  /** The raw figures backing the narrative (shown as chips / kept on AI merge). */
  metrics: string[];
};

const plural = (n: number, one: string, many = `${one}s`) =>
  n === 1 ? one : many;

const LABEL = new Map(MR_INPUTS.map((i) => [i.key, i.label]));

function narrativeFor(
  key: MrInputKey,
  s: ManagementReviewSnapshot,
): { narrative: string; metrics: string[] } {
  switch (key) {
    case "prior_actions":
      return s.reviewsHeld === 0
        ? {
            narrative:
              "This is the organisation's first recorded management review, so there are no actions carried over from a previous review.",
            metrics: ["Reviews held: 0"],
          }
        : {
            narrative:
              s.openReviewActions === 0
                ? `All actions from the ${s.reviewsHeld} previous management ${plural(s.reviewsHeld, "review")} have been completed.`
                : `${s.openReviewActions} action ${plural(s.openReviewActions, "item")} from previous management reviews remain open and should be progressed to closure.`,
            metrics: [
              `Reviews held: ${s.reviewsHeld}`,
              `Open review actions: ${s.openReviewActions}`,
            ],
          };
    case "external_internal":
      return {
        narrative:
          "Record any changes in external and internal issues relevant to the ISMS (e.g. regulatory, organisational or technology changes) since the last review. No material change has been captured automatically; confirm or update at the meeting.",
        metrics: [
          `ISMS readiness: ${s.readinessOverall}% (${s.readinessBand})`,
        ],
      };
    case "nonconformities":
      return {
        narrative:
          s.openNonconformities === 0
            ? "There are no open nonconformities; corrective actions from prior findings have been closed (clause 10)."
            : `${s.openNonconformities} ${plural(s.openNonconformities, "nonconformity", "nonconformities")} remain open${s.openMajorNonconformities > 0 ? `, including ${s.openMajorNonconformities} major/high` : ""}. Corrective-action progress should be reviewed.`,
        metrics: [
          `Open nonconformities: ${s.openNonconformities}`,
          `Major/high: ${s.openMajorNonconformities}`,
        ],
      };
    case "monitoring": {
      const measuresNarr =
        s.measuresActive === 0
          ? "No monitoring & measurement programme has been set up yet (clause 9.1); determine what to monitor and measure."
          : `The monitoring & measurement programme (clause 9.1) has ${s.measuresActive} active ${plural(s.measuresActive, "measure")}, ${s.measuresWithResult} with recorded results (${s.measuresCurrentPct}% within their cadence)${s.measuresOverdue > 0 ? `, with ${s.measuresOverdue} ${plural(s.measuresOverdue, "measurement")} overdue` : ""}.`;
      return {
        narrative: `${measuresNarr} Supporting ISMS performance: ${s.implementedPct}% of applicable Annex A controls implemented, evidence coverage ${s.evidencePct}% (${s.staleEvidence} expired/expiring) and clause 4–10 conformance ${s.clausePct}%.`,
        metrics: [
          `Active measures: ${s.measuresActive}`,
          `Measures with results: ${s.measuresWithResult}`,
          `Results within cadence: ${s.measuresCurrentPct}%`,
          `Overdue measurements: ${s.measuresOverdue}`,
          `Controls implemented: ${s.implementedPct}%`,
          `Evidence coverage: ${s.evidencePct}%`,
          `Clause conformance: ${s.clausePct}%`,
        ],
      };
    }
    case "audit_results":
      return {
        narrative:
          s.auditsClosed + s.auditsOpen === 0
            ? "No internal audits have been conducted yet; an internal audit programme should be scheduled (clause 9.2)."
            : `Internal audit results: ${s.auditsClosed} audit ${plural(s.auditsClosed, "cycle")} closed and ${s.auditsOpen} in progress, with ${s.openFindings} open ${plural(s.openFindings, "finding")} to address.`,
        metrics: [
          `Audits closed: ${s.auditsClosed}`,
          `Audits open: ${s.auditsOpen}`,
          `Open findings: ${s.openFindings}`,
        ],
      };
    case "objectives": {
      const objNarr =
        s.objectivesActive === 0
          ? "No information security objectives are currently active (clause 6.2); set measurable objectives at the relevant functions and levels."
          : `Of ${s.objectivesActive} active information security ${plural(s.objectivesActive, "objective")}, ${s.objectivesMeasurable} ${s.objectivesMeasurable === 1 ? "is" : "are"} measurable and average progress toward target is ${s.objectivesAvgProgressPct}%${s.objectivesOverdue > 0 ? `; ${s.objectivesOverdue} ${plural(s.objectivesOverdue, "target")} ${s.objectivesOverdue === 1 ? "is" : "are"} overdue` : ""}. ${s.objectivesAchieved} ${plural(s.objectivesAchieved, "objective")} ${s.objectivesAchieved === 1 ? "has" : "have"} been achieved.`;
      return {
        narrative: `${objNarr} Overall ISMS readiness is ${s.readinessOverall}% (${s.readinessBand}), with the SoA ${s.soaCompletenessPct}% complete and ${s.implementedPct}% of controls implemented.`,
        metrics: [
          `Active objectives: ${s.objectivesActive}`,
          `Measurable: ${s.objectivesMeasurable}`,
          `Avg progress: ${s.objectivesAvgProgressPct}%`,
          `Achieved: ${s.objectivesAchieved}`,
          `Overdue targets: ${s.objectivesOverdue}`,
          `Readiness: ${s.readinessOverall}%`,
        ],
      };
    }
    case "interested_parties":
      return {
        narrative:
          "Capture feedback from interested parties (customers, regulators, partners, employees) relevant to information security. No feedback has been logged automatically; record any received at the meeting.",
        metrics: [],
      };
    case "interested_party_changes":
      return {
        narrative:
          "Review changes in the needs and expectations of interested parties relevant to the ISMS since the last review (clause 9.3.2 c — new contractual, regulatory or customer security requirements). Confirm against the Interested-parties register and update the requirements it records.",
        metrics: [],
      };
    case "risk_status":
      return {
        narrative: `Risk assessment and treatment status: ${s.riskOpen} open ${plural(s.riskOpen, "risk")}, with risk-treatment coverage at ${s.riskTreatmentCoveragePct}%. ${s.untreatedRisks} mitigate-${plural(s.untreatedRisks, "risk")} ${s.untreatedRisks === 1 ? "has" : "have"} no control mapped, and ${s.controlsWithoutRisk} applicable ${plural(s.controlsWithoutRisk, "control")} ${s.controlsWithoutRisk === 1 ? "is" : "are"} not yet traced to a risk.`,
        metrics: [
          `Open risks: ${s.riskOpen}`,
          `Treatment coverage: ${s.riskTreatmentCoveragePct}%`,
          `Untreated risks: ${s.untreatedRisks}`,
          `Controls without a risk: ${s.controlsWithoutRisk}`,
        ],
      };
    case "improvement": {
      const ops: string[] = [];
      if (!s.stage1Ready)
        ops.push(
          `complete the ${s.stage1Total - s.stage1Passed} remaining Stage 1 documentation ${plural(s.stage1Total - s.stage1Passed, "gate")}`,
        );
      else if (!s.stage2Ready)
        ops.push(
          `close the ${s.stage2Total - s.stage2Passed} Stage 2 implementation ${plural(s.stage2Total - s.stage2Passed, "gate")}`,
        );
      if (s.openNonconformities > 0)
        ops.push(
          `close ${s.openNonconformities} open ${plural(s.openNonconformities, "nonconformity", "nonconformities")}`,
        );
      if (s.staleEvidence > 0)
        ops.push(
          `refresh ${s.staleEvidence} stale evidence ${plural(s.staleEvidence, "reference")}`,
        );
      if (s.untreatedRisks > 0)
        ops.push(
          `assign controls to ${s.untreatedRisks} untreated ${plural(s.untreatedRisks, "risk")}`,
        );
      if (s.controlsWithoutRisk > 0)
        ops.push(
          `trace ${s.controlsWithoutRisk} ${plural(s.controlsWithoutRisk, "control")} to a risk or record a non-risk justification`,
        );
      if (s.obligationsOverdue > 0)
        ops.push(
          `clear ${s.obligationsOverdue} overdue ISMS ${plural(s.obligationsOverdue, "obligation")}`,
        );
      const top = ops.slice(0, 4);
      return {
        narrative:
          top.length > 0
            ? `Opportunities for continual improvement: ${top.join("; ")}.`
            : "No material gaps are outstanding; maintain the ISMS through continual improvement and the surveillance cycle.",
        metrics: [
          `Stage 1: ${s.stage1Passed}/${s.stage1Total}`,
          `Stage 2: ${s.stage2Passed}/${s.stage2Total}`,
        ],
      };
    }
  }
}

/** Build all nine clause-9.3 input sections, grounded in the snapshot. */
export function buildManagementReviewInputs(
  s: ManagementReviewSnapshot,
): MrInputSection[] {
  return MR_INPUTS.map((i) => {
    const { narrative, metrics } = narrativeFor(i.key, s);
    return {
      key: i.key,
      label: LABEL.get(i.key) ?? i.label,
      narrative,
      metrics,
    };
  });
}
