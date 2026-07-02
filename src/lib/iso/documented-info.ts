/**
 * Pure ISO/IEC 27001 clause 7.5 documented-information index — the mandatory
 * documented items the ISMS must produce and control, mapped to their clause
 * and to whether the platform currently holds them (derived from the same flags
 * the dashboard already computes). The information security policy (5.2) is
 * maintained outside the platform; competence evidence (7.2) is now tracked in
 * the competence register and is included here. No prisma/next imports.
 */

export type DocItem = {
  key: string;
  label: string;
  clause: string;
  present: boolean;
  detail: string;
  fixHref: string;
};

export type DocumentedInfoInput = {
  scopeSet: boolean;
  riskCount: number;
  /**
   * Whether the org has authored a Statement of Applicability at all (any SoA
   * entry recorded). This is an *existence* signal — clause 7.5 asks whether the
   * mandatory document is held, not whether it is 100% complete (the latter is a
   * Stage 1 readiness gate). soaCompletenessPct only colours the detail line.
   */
  soaAuthored: boolean;
  soaCompletenessPct: number;
  objectivesSet: boolean;
  monitoringPerformed: boolean;
  internalAuditDone: boolean;
  managementReviewDone: boolean;
  /** Applicable Annex A controls carrying at least one evidence reference. */
  evidenceWithEvidence: number;
  /** At least one competence record retains documented evidence (clause 7.2 d). */
  competenceEvidenceRetained: boolean;
};

export type DocumentedInfo = {
  items: DocItem[];
  present: number;
  total: number;
  completePct: number;
};

export function documentedInfoChecklist(
  input: DocumentedInfoInput,
): DocumentedInfo {
  const items: DocItem[] = [
    {
      key: "scope",
      label: "ISMS scope",
      clause: "4.3",
      present: input.scopeSet,
      detail: input.scopeSet
        ? "Scope, boundaries and interested parties recorded."
        : "Define and document the ISMS scope.",
      fixHref: "/iso/scope",
    },
    {
      key: "risk-assessment",
      label: "Risk assessment process & results",
      clause: "6.1.2 / 8.2",
      present: input.riskCount > 0,
      detail:
        input.riskCount > 0
          ? `${input.riskCount} risk${input.riskCount === 1 ? "" : "s"} identified, scored and recorded.`
          : "Perform and document the information security risk assessment.",
      fixHref: "/iso/risks",
    },
    {
      // Existence check (clause 7.5): is an SoA held? Completeness (every
      // applicable control justified) is a separate Stage 1 readiness gate, so
      // a partially-justified SoA still counts as a held document here.
      key: "soa",
      label: "Statement of Applicability",
      clause: "6.1.3 d)",
      present: input.soaAuthored,
      detail: !input.soaAuthored
        ? "Author the Statement of Applicability."
        : input.soaCompletenessPct >= 100
          ? "SoA authored; every applicable Annex A control is justified."
          : `SoA authored; ${input.soaCompletenessPct}% of applicable controls justified.`,
      fixHref: "/iso/soa",
    },
    {
      key: "rtp",
      label: "Risk treatment plan",
      clause: "6.1.3 e) / 8.3",
      present: input.riskCount > 0,
      detail:
        input.riskCount > 0
          ? "Risk treatment decisions recorded; the RTP is generated from the risk register."
          : "Record risk treatments to produce the risk treatment plan.",
      fixHref: "/iso/risks",
    },
    {
      key: "objectives",
      label: "Information security objectives",
      clause: "6.2",
      present: input.objectivesSet,
      detail: input.objectivesSet
        ? "At least one measurable objective is documented."
        : "Set measurable information security objectives.",
      fixHref: "/iso/objectives",
    },
    {
      // Existence check: at least one competence record retains documented
      // evidence of competence (clause 7.2 d). The register itself covers the
      // "determine/acquire competence" obligations; this item is the document.
      key: "competence",
      label: "Competence records",
      clause: "7.2",
      present: input.competenceEvidenceRetained,
      detail: input.competenceEvidenceRetained
        ? "Documented evidence of competence is retained in the register."
        : "Record competence requirements and retain evidence of competence.",
      fixHref: "/iso/competence",
    },
    {
      // Existence check: at least one applicable control carries an evidence
      // reference. This is "operational evidence on file", not an assertion that
      // controls are operating effectively (coverage/freshness live elsewhere).
      key: "operational-evidence",
      label: "Operational evidence on file",
      clause: "8.1",
      present: input.evidenceWithEvidence > 0,
      detail:
        input.evidenceWithEvidence > 0
          ? `${input.evidenceWithEvidence} applicable control${input.evidenceWithEvidence === 1 ? "" : "s"} carry at least one evidence reference.`
          : "Attach operational evidence to the Annex A controls.",
      fixHref: "/iso/evidence",
    },
    {
      key: "monitoring",
      label: "Monitoring & measurement results",
      clause: "9.1",
      present: input.monitoringPerformed,
      detail: input.monitoringPerformed
        ? "Results recorded for the monitoring & measurement programme."
        : "Record results for the monitoring & measurement programme.",
      fixHref: "/iso/monitoring",
    },
    {
      key: "internal-audit",
      label: "Internal audit programme & results",
      clause: "9.2",
      present: input.internalAuditDone,
      detail: input.internalAuditDone
        ? "At least one internal audit has been completed and recorded."
        : "Run and record an internal audit (clause 9.2).",
      fixHref: "/iso/internal-audit",
    },
    {
      key: "management-review",
      label: "Management review results",
      clause: "9.3",
      present: input.managementReviewDone,
      detail: input.managementReviewDone
        ? "A management review has been recorded."
        : "Hold and record a management review (clause 9.3).",
      fixHref: "/iso/management-review",
    },
  ];

  const present = items.filter((i) => i.present).length;
  const total = items.length;
  return {
    items,
    present,
    total,
    completePct: total === 0 ? 0 : Math.round((present / total) * 100),
  };
}
