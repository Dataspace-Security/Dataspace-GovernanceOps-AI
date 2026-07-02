// ISO/IEC 27001:2022 ISMS readiness report (Sprint 45, ISO-15).
// A self-contained, framework-pure PDF — no DPDP/SEBI sections — summarising
// certification readiness, the Statement of Applicability, clause conformance,
// nonconformities, certification status and the obligation schedule.

import { PDFDocument, StandardFonts } from "pdf-lib";
import {
  createCursor,
  toneColor,
  PDF_INK,
  PDF_MUTED,
  PDF_NAVY,
  PDF_OK,
  PDF_WARN,
  PDF_BAD,
} from "@/lib/pdf/layout";

export type IsoReportInput = {
  org: string;
  generatedAt: string; // ISO timestamp (injected — module stays deterministic)
  readinessOverall: number;
  readinessBand: string;
  soaCompletenessPct: number;
  implementedPct: number;
  soaImplemented: number;
  soaApplicable: number;
  clausePct: number;
  riskCoveragePct: number;
  certStage: string;
  certBody: string | null;
  certNumber: string | null;
  expiresAt: string | null;
  nextAuditDate: string | null;
  openNonconformities: number;
  openMajorNonconformities: number;
  auditsClosed: number;
  reviewsHeld: number;
  obligationsOverdue: number;
  evidencePct: number;
  evidenceWithEvidence: number;
  evidenceApplicable: number;
  staleEvidence: number;
  ownedControls: number;
  stage1Passed: number;
  stage1Total: number;
  stage1Ready: boolean;
  stage1Blockers: string[];
  stage2Passed: number;
  stage2Total: number;
  stage2Ready: boolean;
  stage2Blockers: string[];
  controlRiskCoveragePct: number;
  controlsWithRisk: number;
  controlsWithoutRisk: number;
  untreatedRisks: number;
  riskActiveScored: number;
  riskInherentCritical: number;
  riskInherentHigh: number;
  riskInherentMedium: number;
  riskInherentLow: number;
  riskResidualRecorded: number;
  riskBandImproved: number;
  riskBandUnchanged: number;
  riskBandWorsened: number;
  riskResidualMissing: number;
  riskBurndownSnapshots: number;
  riskBurndownElevated: number;
  riskBurndownDelta: number;
  riskBurndownDirection: string;
  assetsTotal: number;
  assetsActive: number;
  assetsSensitive: number;
  assetsOwned: number;
  assetsOwnedPct: number;
  assetsUnowned: number;
  suppliersActive: number;
  suppliersCritical: number;
  suppliersSensitive: number;
  suppliersWithAgreement: number;
  suppliersAgreementPct: number;
  suppliersWithoutAgreement: number;
  suppliersOverdueReviews: number;
  continuityActive: number;
  continuityCritical: number;
  continuityTested: number;
  continuityUntested: number;
  continuityTestedPct: number;
  continuityOverdueTests: number;
  vulnOpen: number;
  vulnOpenElevated: number;
  vulnOverdue: number;
  vulnResolvedPct: number;
  vulnOpenBackups: number;
  accessReviewsTotal: number;
  accessReviewsOpen: number;
  accessReviewsOverdue: number;
  accessReviewsCompletedPct: number;
  accessRevoked: number;
  objectivesActive: number;
  objectivesMeasurable: number;
  objectivesAchieved: number;
  objectivesAvgProgressPct: number;
  objectivesOverdue: number;
  measuresActive: number;
  measuresWithResult: number;
  measuresWithMethod: number;
  measuresCurrentPct: number;
  measuresOverdue: number;
  competenceTotal: number;
  competenceMet: number;
  competenceWithEvidence: number;
  competenceGaps: number;
  competenceMetPct: number;
  communicationActive: number;
  communicationPerformed: number;
  communicationCurrentPct: number;
  communicationOverdue: number;
  awarenessActive: number;
  awarenessAvgCompletionPct: number;
  awarenessCoversAllTopics: boolean;
  awarenessOverdue: number;
  policiesTotal: number;
  policiesInPlace: number;
  policiesApproved: number;
  policiesCoverage: number;
  policiesReviewOverdue: number;
  legalTotal: number;
  legalAddressed: number;
  legalGaps: number;
  legalAddressedPct: number;
  legalOverdueReviews: number;
  partiesActive: number;
  partiesAddressed: number;
  partiesAddressedPct: number;
  partiesOverdueReviews: number;
  contextLive: number;
  contextInternal: number;
  contextExternal: number;
  contextThreats: number;
  contextOpportunities: number;
  contextAddressedPct: number;
  contextOverdueReviews: number;
  contextBalanced: boolean;
  rolesActive: number;
  rolesAssigned: number;
  rolesAssignedPct: number;
  rolesConformanceAssigned: boolean;
  rolesPerformanceAssigned: boolean;
  rolesMandatoryCovered: boolean;
  rolesOverdueReviews: number;
  improvementTotal: number;
  improvementOpen: number;
  improvementImplemented: number;
  improvementImplementedPct: number;
  improvementOverdue: number;
  changesTotal: number;
  changesOpen: number;
  changesImplemented: number;
  changesAssessedPct: number;
  mockAuditStarted: boolean;
  mockAuditOverall: number;
  mockAuditAnswered: number;
  mockAuditTotal: number;
  mockAuditGaps: number;
  mockAuditWeakest: string | null;
  soaSnapshots: number;
  soaSnapshotLatest: string | null;
  scopeStatementPresent: boolean;
  scopeStatementApproved: boolean;
  scopeStatementText: string;
  documentedInfo: { label: string; clause: string; present: boolean }[];
  byTheme: { label: string; implemented: number; applicable: number }[];
  byClause: { label: string; pct: number }[];
  /** Clause 9.3 management-review input pack (deterministic, grounded). */
  managementReviewInputs: { label: string; narrative: string }[];
};

export async function buildIsoReportPdf(
  d: IsoReportInput,
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const c = createCursor(pdf, font, bold);
  const { M } = c;

  // ── Masthead ──
  c.text("ISO/IEC 27001:2022", M, 20, bold, PDF_NAVY);
  c.y -= 22;
  c.text("ISMS Readiness Report", M, 13, font, PDF_INK);
  c.y -= 16;
  c.text(
    `${d.org} · generated ${d.generatedAt.slice(0, 10)}`,
    M,
    9.5,
    font,
    PDF_MUTED,
  );
  c.y -= 6;

  // ── Readiness summary ──
  c.section("Certification readiness");
  c.metric(
    "Overall readiness",
    `${d.readinessOverall}% · ${d.readinessBand}`,
    toneColor(d.readinessOverall),
  );
  c.metric(
    "Statement of Applicability",
    `${d.soaCompletenessPct}% justified · ${d.soaImplemented}/${d.soaApplicable} implemented`,
    toneColor(d.soaCompletenessPct),
  );
  c.metric(
    "Clause conformance (4–10)",
    `${d.clausePct}%`,
    toneColor(d.clausePct),
  );
  c.metric(
    "Risk treatment coverage",
    `${d.riskCoveragePct}%`,
    toneColor(d.riskCoveragePct),
  );
  c.metric(
    "Internal audits closed / reviews held",
    `${d.auditsClosed} / ${d.reviewsHeld}`,
  );
  c.metric(
    "Open nonconformities",
    `${d.openNonconformities} open · ${d.openMajorNonconformities} major/high`,
    d.openMajorNonconformities > 0
      ? PDF_BAD
      : d.openNonconformities > 0
        ? PDF_WARN
        : PDF_OK,
  );

  // ── Evidence & ownership ──
  c.section("Evidence & ownership");
  c.metric(
    "Evidence coverage",
    `${d.evidencePct}% · ${d.evidenceWithEvidence}/${d.evidenceApplicable} applicable controls`,
    toneColor(d.evidencePct),
  );
  c.metric(
    "Stale evidence (expired / expiring)",
    String(d.staleEvidence),
    d.staleEvidence > 0 ? PDF_WARN : PDF_OK,
  );
  c.metric(
    "Control ownership",
    `${d.ownedControls}/${d.evidenceApplicable} applicable controls have an owner`,
    d.ownedControls >= d.evidenceApplicable && d.evidenceApplicable > 0
      ? PDF_OK
      : PDF_INK,
  );

  // ── Stage 1 (documentation) readiness ──
  c.section("Stage 1 readiness");
  c.metric(
    "Documentation gates met",
    `${d.stage1Passed}/${d.stage1Total}${d.stage1Ready ? " · ready for Stage 1" : ""}`,
    d.stage1Ready
      ? PDF_OK
      : d.stage1Passed >= d.stage1Total / 2
        ? PDF_WARN
        : PDF_BAD,
  );
  if (d.stage1Blockers.length > 0) {
    c.ensure(16);
    c.y -= 14;
    c.text("Outstanding gates:", M, 9, font, PDF_MUTED);
    for (const b of d.stage1Blockers) {
      c.ensure(14);
      c.y -= 13;
      c.text(`•  ${b}`, M + 8, 9, font, PDF_INK);
    }
    c.y -= 4;
  }

  // ── Stage 2 (certification audit) readiness ──
  c.section("Stage 2 readiness");
  c.metric(
    "Implementation gates met",
    `${d.stage2Passed}/${d.stage2Total}${d.stage2Ready ? " · ready for Stage 2" : ""}`,
    d.stage2Ready
      ? PDF_OK
      : d.stage2Passed >= d.stage2Total / 2
        ? PDF_WARN
        : PDF_BAD,
  );
  if (d.stage2Blockers.length > 0) {
    c.ensure(16);
    c.y -= 14;
    c.text("Outstanding gates:", M, 9, font, PDF_MUTED);
    for (const b of d.stage2Blockers) {
      c.ensure(14);
      c.y -= 13;
      c.text(`•  ${b}`, M + 8, 9, font, PDF_INK);
    }
    c.y -= 4;
  }

  // ── Risk ⇄ control traceability (clause 6.1.3) ──
  c.section("Risk & control traceability");
  c.metric(
    "Controls risk-justified",
    `${d.controlsWithRisk} of applicable · ${d.controlRiskCoveragePct}%`,
    toneColor(d.controlRiskCoveragePct),
  );
  c.metric(
    "Applicable controls with no linked risk",
    String(d.controlsWithoutRisk),
    d.controlsWithoutRisk > 0 ? PDF_WARN : PDF_OK,
  );
  c.metric(
    "Open risks with no control mapped",
    String(d.untreatedRisks),
    d.untreatedRisks > 0 ? PDF_BAD : PDF_OK,
  );

  // ── Risk heat map (clause 6.1.3 / ISO 27005) ──
  if (d.riskActiveScored > 0) {
    c.section("Risk heat map (clause 6.1.3)");
    c.metric(
      "Inherent risk profile",
      `${d.riskInherentCritical} critical · ${d.riskInherentHigh} high · ${d.riskInherentMedium} medium · ${d.riskInherentLow} low`,
      d.riskInherentCritical > 0
        ? PDF_BAD
        : d.riskInherentHigh > 0
          ? PDF_WARN
          : PDF_OK,
    );
    c.metric(
      "Residual risk recorded",
      `${d.riskResidualRecorded} of ${d.riskActiveScored} active risk(s)`,
      d.riskResidualMissing > 0 ? PDF_WARN : PDF_OK,
    );
    c.metric(
      "Treatment effect (band movement)",
      `${d.riskBandImproved} reduced · ${d.riskBandUnchanged} unchanged · ${d.riskBandWorsened} increased`,
      d.riskBandWorsened > 0 ? PDF_WARN : PDF_OK,
    );
    if (d.riskBurndownSnapshots > 0) {
      c.metric(
        "Burndown (high + critical over time)",
        `${d.riskBurndownElevated} now · ${d.riskBurndownDirection}${
          d.riskBurndownSnapshots >= 2
            ? ` (${d.riskBurndownDelta > 0 ? "+" : ""}${d.riskBurndownDelta} across ${d.riskBurndownSnapshots} snapshots)`
            : ""
        }`,
        d.riskBurndownDelta > 0
          ? PDF_BAD
          : d.riskBurndownElevated === 0
            ? PDF_OK
            : PDF_WARN,
      );
    }
  }

  // ── Asset inventory (Annex A 5.9 / 5.12) ──
  c.section("Asset inventory (Annex A 5.9 / 5.12)");
  c.metric(
    "Assets recorded",
    `${d.assetsTotal} · ${d.assetsActive} active`,
    d.assetsActive > 0 ? PDF_OK : PDF_WARN,
  );
  c.metric(
    "Active assets with an owner",
    d.assetsActive > 0
      ? `${d.assetsOwned}/${d.assetsActive} (${d.assetsOwnedPct}%)`
      : "—",
    d.assetsActive === 0 ? PDF_MUTED : d.assetsUnowned > 0 ? PDF_BAD : PDF_OK,
  );
  c.metric(
    "Sensitive (confidential / restricted)",
    String(d.assetsSensitive),
    d.assetsSensitive > 0 ? PDF_WARN : PDF_OK,
  );

  // ── Supplier security (Annex A 5.19–5.23) ──
  c.section("Supplier security (Annex A 5.19–5.23)");
  c.metric(
    "Suppliers recorded",
    `${d.suppliersActive} active · ${d.suppliersCritical} critical`,
    d.suppliersActive > 0 ? PDF_OK : PDF_MUTED,
  );
  c.metric(
    "Security addressed in agreement (5.20)",
    d.suppliersActive > 0
      ? `${d.suppliersWithAgreement}/${d.suppliersActive} (${d.suppliersAgreementPct}%)`
      : "—",
    d.suppliersActive === 0
      ? PDF_MUTED
      : d.suppliersWithoutAgreement > 0
        ? PDF_BAD
        : PDF_OK,
  );
  c.metric(
    "Supplier reviews overdue (5.22)",
    String(d.suppliersOverdueReviews),
    d.suppliersOverdueReviews > 0 ? PDF_WARN : PDF_OK,
  );

  // ── Business continuity & ICT readiness (Annex A 5.29 / 5.30) ──
  if (d.continuityActive > 0) {
    c.section("Business continuity & ICT readiness (Annex A 5.29 / 5.30)");
    c.metric(
      "Plans recorded",
      `${d.continuityActive} active · ${d.continuityCritical} critical`,
      PDF_NAVY,
    );
    c.metric(
      "Tested (5.30)",
      `${d.continuityTested}/${d.continuityActive} (${d.continuityTestedPct}%)`,
      d.continuityUntested > 0 ? PDF_WARN : PDF_OK,
    );
    c.metric(
      "Continuity tests overdue",
      String(d.continuityOverdueTests),
      d.continuityOverdueTests > 0 ? PDF_BAD : PDF_OK,
    );
  }

  // ── Vulnerabilities, patching & backups (Annex A 8.8 / 8.13) ──
  if (d.vulnOpen > 0 || d.vulnResolvedPct < 100) {
    c.section("Vulnerabilities, patching & backups (Annex A 8.8 / 8.13)");
    c.metric(
      "Open items",
      `${d.vulnOpen} open · ${d.vulnOpenElevated} critical/high`,
      d.vulnOpenElevated > 0 ? PDF_WARN : PDF_NAVY,
    );
    c.metric(
      "Resolved",
      `${d.vulnResolvedPct}% of items pursued`,
      d.vulnResolvedPct >= 80 ? PDF_OK : PDF_WARN,
    );
    c.metric(
      "Overdue remediation / tests",
      String(d.vulnOverdue),
      d.vulnOverdue > 0 ? PDF_BAD : PDF_OK,
    );
    c.metric(
      "Backup restore-tests open (8.13)",
      String(d.vulnOpenBackups),
      PDF_NAVY,
    );
  }

  // ── Access reviews (Annex A 5.18) ──
  if (d.accessReviewsTotal > 0) {
    c.section("Access reviews (Annex A 5.18)");
    c.metric(
      "Campaigns",
      `${d.accessReviewsTotal} total · ${d.accessReviewsOpen} open`,
      PDF_NAVY,
    );
    c.metric(
      "Completed",
      `${d.accessReviewsCompletedPct}% this cycle`,
      d.accessReviewsCompletedPct >= 80 ? PDF_OK : PDF_WARN,
    );
    c.metric(
      "Overdue campaigns",
      String(d.accessReviewsOverdue),
      d.accessReviewsOverdue > 0 ? PDF_BAD : PDF_OK,
    );
    c.metric("Access rights revoked", String(d.accessRevoked), PDF_NAVY);
  }

  // ── Information security objectives (clause 6.2) ──
  c.section("Information security objectives (clause 6.2)");
  c.metric(
    "Active objectives",
    `${d.objectivesActive} · ${d.objectivesMeasurable} measurable`,
    d.objectivesMeasurable > 0 ? PDF_OK : PDF_WARN,
  );
  c.metric(
    "Average progress to target",
    d.objectivesMeasurable > 0 ? `${d.objectivesAvgProgressPct}%` : "—",
    d.objectivesMeasurable > 0
      ? toneColor(d.objectivesAvgProgressPct)
      : PDF_MUTED,
  );
  c.metric("Achieved", String(d.objectivesAchieved), PDF_OK);
  c.metric(
    "Overdue targets",
    String(d.objectivesOverdue),
    d.objectivesOverdue > 0 ? PDF_BAD : PDF_OK,
  );

  // ── Monitoring & measurement (clause 9.1) ──
  c.section("Monitoring & measurement (clause 9.1)");
  c.metric(
    "Active measures",
    `${d.measuresActive} · ${d.measuresWithResult} with results · ${d.measuresWithMethod} with method`,
    d.measuresWithResult > 0 ? PDF_OK : PDF_WARN,
  );
  c.metric(
    "Results within cadence",
    d.measuresActive > 0 ? `${d.measuresCurrentPct}%` : "—",
    d.measuresActive > 0 ? toneColor(d.measuresCurrentPct) : PDF_MUTED,
  );
  c.metric(
    "Overdue measurements",
    String(d.measuresOverdue),
    d.measuresOverdue > 0 ? PDF_BAD : PDF_OK,
  );

  // ── Competence (clause 7.2) ──
  if (d.competenceTotal > 0) {
    c.section("Competence (clause 7.2)");
    c.metric(
      "Roles competent",
      `${d.competenceMet}/${d.competenceTotal} (${d.competenceMetPct}%)`,
      d.competenceMet >= d.competenceTotal ? PDF_OK : PDF_WARN,
    );
    c.metric(
      "Records with evidence",
      String(d.competenceWithEvidence),
      d.competenceWithEvidence > 0 ? PDF_OK : PDF_BAD,
    );
    c.metric(
      "Open competence gaps",
      String(d.competenceGaps),
      d.competenceGaps > 0 ? PDF_BAD : PDF_OK,
    );
  }

  // ── Awareness (clause 7.3) ──
  if (d.awarenessActive > 0) {
    c.section("Awareness (clause 7.3)");
    c.metric("Active activities", String(d.awarenessActive), PDF_NAVY);
    c.metric(
      "Average completion",
      `${d.awarenessAvgCompletionPct}% of audience`,
      toneColor(d.awarenessAvgCompletionPct),
    );
    c.metric(
      "Required topics (7.3 a/b/c)",
      d.awarenessCoversAllTopics ? "all covered" : "not all covered",
      d.awarenessCoversAllTopics ? PDF_OK : PDF_WARN,
    );
    c.metric(
      "Overdue activities",
      String(d.awarenessOverdue),
      d.awarenessOverdue > 0 ? PDF_BAD : PDF_OK,
    );
  }

  // ── Communication (clause 7.4) ──
  if (d.communicationActive > 0) {
    c.section("Communication (clause 7.4)");
    c.metric("Active communications", String(d.communicationActive), PDF_NAVY);
    c.metric(
      "Performed",
      `${d.communicationPerformed}/${d.communicationActive} (${d.communicationCurrentPct}% current)`,
      d.communicationCurrentPct >= 100 ? PDF_OK : PDF_WARN,
    );
    c.metric(
      "Overdue communications",
      String(d.communicationOverdue),
      d.communicationOverdue > 0 ? PDF_BAD : PDF_OK,
    );
  }

  // ── Context & issues (clause 4.1) ──
  if (d.contextLive > 0) {
    c.section("Context of the organisation (clause 4.1)");
    c.metric(
      "Issues on register",
      `${d.contextLive} (${d.contextInternal} internal / ${d.contextExternal} external)`,
      d.contextBalanced ? PDF_OK : PDF_WARN,
    );
    c.metric(
      "Threats / opportunities",
      `${d.contextThreats} / ${d.contextOpportunities}`,
      PDF_NAVY,
    );
    c.metric(
      "Implications documented",
      `${d.contextAddressedPct}%`,
      d.contextAddressedPct >= 100 ? PDF_OK : PDF_WARN,
    );
    c.metric(
      "Reviews overdue",
      String(d.contextOverdueReviews),
      d.contextOverdueReviews > 0 ? PDF_BAD : PDF_OK,
    );
  }

  // ── Interested parties (clause 4.2) ──
  if (d.partiesActive > 0) {
    c.section("Interested parties (clause 4.2)");
    c.metric(
      "Requirements addressed",
      `${d.partiesAddressed}/${d.partiesActive} (${d.partiesAddressedPct}%)`,
      d.partiesAddressed >= d.partiesActive ? PDF_OK : PDF_WARN,
    );
    c.metric(
      "Reviews overdue",
      String(d.partiesOverdueReviews),
      d.partiesOverdueReviews > 0 ? PDF_BAD : PDF_OK,
    );
  }

  // ── Roles, responsibilities & authorities (clause 5.3) ──
  if (d.rolesActive > 0) {
    c.section("Roles & responsibilities (clause 5.3)");
    c.metric(
      "Roles assigned",
      `${d.rolesAssigned}/${d.rolesActive} (${d.rolesAssignedPct}%)`,
      d.rolesAssigned >= d.rolesActive ? PDF_OK : PDF_WARN,
    );
    c.metric(
      "Mandatory 5.3 duties",
      `${
        (d.rolesConformanceAssigned ? 1 : 0) +
        (d.rolesPerformanceAssigned ? 1 : 0)
      }/2 assigned (conformance, performance reporting)`,
      d.rolesMandatoryCovered ? PDF_OK : PDF_BAD,
    );
    c.metric(
      "Reviews overdue",
      String(d.rolesOverdueReviews),
      d.rolesOverdueReviews > 0 ? PDF_BAD : PDF_OK,
    );
  }

  // ── Continual improvement / OFI log (clause 10.1) ──
  if (d.improvementTotal > 0) {
    c.section("Continual improvement (clause 10.1)");
    c.metric(
      "Implemented",
      `${d.improvementImplemented}/${d.improvementTotal} (${d.improvementImplementedPct}%)`,
      d.improvementImplementedPct >= 50 ? PDF_OK : PDF_WARN,
    );
    c.metric("Open opportunities", String(d.improvementOpen), PDF_NAVY);
    c.metric(
      "Overdue",
      String(d.improvementOverdue),
      d.improvementOverdue > 0 ? PDF_BAD : PDF_OK,
    );
  }

  // ── Planning of changes (clause 6.3) ──
  if (d.changesTotal > 0) {
    c.section("Planning of changes (clause 6.3)");
    c.metric(
      "Impact assessed",
      `${d.changesAssessedPct}% of active changes`,
      d.changesAssessedPct >= 100 ? PDF_OK : PDF_WARN,
    );
    c.metric("Implemented", String(d.changesImplemented), PDF_NAVY);
    c.metric(
      "Open changes",
      String(d.changesOpen),
      d.changesOpen > 0 ? PDF_WARN : PDF_OK,
    );
  }

  // ── Scope of the ISMS (clause 4.3) ──
  if (d.scopeStatementPresent && d.scopeStatementText.trim()) {
    c.section("Scope of the ISMS (clause 4.3)");
    c.metric(
      "Status",
      d.scopeStatementApproved ? "Approved" : "Draft",
      d.scopeStatementApproved ? PDF_OK : PDF_WARN,
    );
    for (const para of d.scopeStatementText.split(/\n\s*\n/)) {
      const t = para.trim();
      if (t) c.paragraph(t, 9, PDF_INK);
    }
  }

  // ── Stage 2 audit rehearsal (clause 9.2) ──
  if (d.mockAuditStarted) {
    c.section("Stage 2 audit rehearsal (clause 9.2)");
    c.metric(
      "Mock readiness",
      `${d.mockAuditOverall}% (${d.mockAuditAnswered}/${d.mockAuditTotal} rated)`,
      d.mockAuditOverall >= 80 ? PDF_OK : PDF_WARN,
    );
    c.metric(
      "Open gaps",
      String(d.mockAuditGaps),
      d.mockAuditGaps > 0 ? PDF_BAD : PDF_OK,
    );
    if (d.mockAuditWeakest) {
      c.metric("Weakest area", d.mockAuditWeakest, PDF_NAVY);
    }
  }

  // ── SoA version history (clause 7.5) ──
  if (d.soaSnapshots > 0) {
    c.section("SoA version history (clause 7.5)");
    c.metric("Versions captured", String(d.soaSnapshots), PDF_OK);
    if (d.soaSnapshotLatest) {
      c.metric("Latest snapshot", d.soaSnapshotLatest, PDF_NAVY);
    }
  }

  // ── Legal & regulatory requirements (Annex A 5.31) ──
  if (d.legalTotal > 0) {
    c.section("Legal & regulatory requirements (Annex A 5.31)");
    c.metric(
      "Requirements addressed",
      `${d.legalAddressed}/${d.legalTotal} (${d.legalAddressedPct}%)`,
      d.legalAddressed >= d.legalTotal ? PDF_OK : PDF_WARN,
    );
    c.metric(
      "Open gaps",
      String(d.legalGaps),
      d.legalGaps > 0 ? PDF_BAD : PDF_OK,
    );
    c.metric(
      "Reviews overdue",
      String(d.legalOverdueReviews),
      d.legalOverdueReviews > 0 ? PDF_BAD : PDF_OK,
    );
  }

  // ── Documented information (clause 7.5) ──
  if (d.documentedInfo.length > 0) {
    const held = d.documentedInfo.filter((x) => x.present).length;
    c.section("Documented information (clause 7.5)");
    c.metric(
      "Mandatory items held",
      `${held}/${d.documentedInfo.length}`,
      held >= d.documentedInfo.length ? PDF_OK : PDF_WARN,
    );
    for (const doc of d.documentedInfo) {
      c.metric(
        `${doc.label} (${doc.clause})`,
        doc.present ? "held" : "missing",
        doc.present ? PDF_OK : PDF_BAD,
      );
    }
  }

  // ── ISMS policies (clause 5.2 / Annex A 5.1) ──
  c.section("ISMS policies (clause 5.2 / Annex A 5.1)");
  c.metric(
    "Policy coverage",
    `${d.policiesInPlace}/${d.policiesTotal} in place (${d.policiesCoverage}%)`,
    toneColor(d.policiesCoverage),
  );
  c.metric("Approved", String(d.policiesApproved), PDF_OK);
  c.metric(
    "Reviews overdue",
    String(d.policiesReviewOverdue),
    d.policiesReviewOverdue > 0 ? PDF_WARN : PDF_OK,
  );

  // ── Certification status ──
  c.section("Certification status");
  c.metric("Lifecycle stage", d.certStage, PDF_NAVY);
  if (d.certBody) c.metric("Certification body", d.certBody);
  if (d.certNumber) c.metric("Certificate number", d.certNumber);
  if (d.nextAuditDate) c.metric("Next audit", d.nextAuditDate);
  if (d.expiresAt) c.metric("Certificate expires", d.expiresAt);
  c.metric(
    "Overdue obligations",
    String(d.obligationsOverdue),
    d.obligationsOverdue > 0 ? PDF_BAD : PDF_OK,
  );

  // ── Annex A by theme ──
  if (d.byTheme.length > 0) {
    c.section("Annex A implementation by theme");
    for (const t of d.byTheme) {
      const pct =
        t.applicable === 0
          ? 0
          : Math.round((t.implemented / t.applicable) * 100);
      c.bar(t.label, pct, `${t.implemented}/${t.applicable} implemented`);
    }
  }

  // ── Clause conformance ──
  if (d.byClause.length > 0) {
    c.section("Clause conformance (clauses 4–10)");
    for (const cl of d.byClause) c.bar(cl.label, cl.pct, `${cl.pct}%`);
  }

  // ── Management review inputs (clause 9.3) ──
  if (d.managementReviewInputs.length > 0) {
    c.section("Management review inputs (clause 9.3)");
    for (const mr of d.managementReviewInputs) {
      c.ensure(20);
      c.y -= 14;
      c.text(mr.label, M, 10, bold, PDF_NAVY);
      c.paragraph(mr.narrative, 9.5, PDF_INK);
      c.y -= 4;
    }
  }

  c.ensure(30);
  c.y -= 20;
  c.text(
    "Generated by GovernanceOps AI · ISO/IEC 27001 control codes used under fair reference; normative text not reproduced.",
    M,
    7.5,
    font,
    PDF_MUTED,
  );

  return pdf.save();
}
