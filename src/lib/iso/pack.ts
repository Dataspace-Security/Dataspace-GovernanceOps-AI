// ISO/IEC 27001 Audit-Pack summary (Sprint 45, ISO-15). Entitlement-gated read
// aggregation folded into the org Audit Pack PDF. Returns null when the org is
// not entitled to iso_27001 (the PDF builder then omits the ISO section).

import { prisma } from "@/lib/prisma";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { getIsoWorkspace } from "./queries";
import { auditRollup } from "./audit";
import { reviewRollup } from "./review";
import { obligationRollup } from "./obligations";
import { buildCapaLog, capaRollup } from "./capa";
import { ISO_27001_ANNEX_A } from "./catalog";
import { evidenceCoverage } from "./soa";
import { freshnessRollup } from "./control-file";
import { buildRiskControlTraceability } from "./traceability";
import { riskHeatMap } from "./risk-heatmap";
import { burndownSeries } from "./risk-burndown";
import { getIsoPolicyRegister } from "./policy-register";
import { remediationRollup } from "./remediation";
import { simulatorScore } from "./audit-sim";
import { BAND_LABEL } from "./readiness";

export type IsoPackSummary = {
  readinessOverall: number;
  readinessBand: string;
  soaCompletenessPct: number;
  implementedPct: number;
  soaImplemented: number;
  soaApplicable: number;
  clausePct: number;
  riskCoveragePct: number;
  riskOpen: number;
  auditsClosed: number;
  auditsOpen: number;
  openFindings: number;
  reviewsHeld: number;
  openReviewActions: number;
  openNonconformities: number;
  openMajorNonconformities: number;
  certStage: string;
  certBody: string | null;
  certNumber: string | null;
  expiresAt: string | null;
  nextAuditDate: string | null;
  obligationsOverdue: number;
  obligationsDue: number;
  /** Applicable controls carrying at least one evidence reference. */
  evidenceWithEvidence: number;
  evidenceApplicable: number;
  evidencePct: number;
  /** Evidence references expired or expiring within 30 days. */
  staleEvidence: number;
  /** Applicable controls with a named owner. */
  ownedControls: number;
  byTheme: { label: string; implemented: number; applicable: number }[];
  /** Stage 1 (documentation) readiness checklist summary. */
  stage1Passed: number;
  stage1Total: number;
  stage1Ready: boolean;
  /** Labels of the failing Stage 1 gates. */
  stage1Blockers: string[];
  /** Stage 2 (certification audit) readiness checklist summary. */
  stage2Passed: number;
  stage2Total: number;
  stage2Ready: boolean;
  /** Labels of the failing Stage 2 gates. */
  stage2Blockers: string[];
  /** Risk ⇄ control traceability (clause 6.1.3). */
  controlRiskCoveragePct: number;
  controlsWithRisk: number;
  /** Applicable controls with no mapped risk. */
  controlsWithoutRisk: number;
  /** Open mitigate-risks with no control mapped. */
  untreatedRisks: number;
  /** Risk heat map (clause 6.1.3 / ISO 27005) — inherent band counts + residual movement. */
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
  /** Risk-treatment burndown (clause 6.1.3 / 8.3). */
  riskBurndownSnapshots: number;
  riskBurndownElevated: number;
  riskBurndownDelta: number;
  riskBurndownDirection: string;
  /** Asset inventory (Annex A 5.9 / 5.12). */
  assetsTotal: number;
  assetsActive: number;
  assetsSensitive: number;
  assetsOwned: number;
  assetsOwnedPct: number;
  assetsUnowned: number;
  /** Supplier security register (Annex A 5.19–5.23). */
  suppliersActive: number;
  suppliersCritical: number;
  suppliersSensitive: number;
  suppliersWithAgreement: number;
  suppliersAgreementPct: number;
  suppliersWithoutAgreement: number;
  suppliersOverdueReviews: number;
  /** Business continuity & ICT readiness (Annex A 5.29 / 5.30). */
  continuityActive: number;
  continuityCritical: number;
  continuityTested: number;
  continuityUntested: number;
  continuityTestedPct: number;
  continuityOverdueTests: number;
  /** Technical vulnerability / patch / backup-test register (Annex A 8.8 / 8.13). */
  vulnOpen: number;
  vulnOpenElevated: number;
  vulnOverdue: number;
  vulnResolvedPct: number;
  vulnOpenBackups: number;
  /** Access-review campaigns (Annex A 5.18). */
  accessReviewsTotal: number;
  accessReviewsOpen: number;
  accessReviewsOverdue: number;
  accessReviewsCompletedPct: number;
  accessRevoked: number;
  /** Information security objectives (clause 6.2). */
  objectivesTotal: number;
  objectivesActive: number;
  objectivesMeasurable: number;
  objectivesAchieved: number;
  objectivesAvgProgressPct: number;
  objectivesOverdue: number;
  /** Monitoring & measurement programme (clause 9.1). */
  measuresActive: number;
  measuresWithResult: number;
  measuresWithMethod: number;
  measuresCurrentPct: number;
  measuresOverdue: number;
  /** Total recorded measurement readings (clause 9.1 history/trend). */
  measurementsRecorded: number;
  /** ISMS policy library (clause 5.2 / Annex A 5.1). */
  policiesTotal: number;
  policiesInPlace: number;
  policiesApproved: number;
  policiesCoverage: number;
  policiesReviewOverdue: number;
  /** Remediation backlog (clause 10.1). */
  remediationTotal: number;
  remediationOpen: number;
  remediationDone: number;
  remediationOverdue: number;
  remediationDonePct: number;
  /** Documented-information index (clause 7.5). */
  documentedInfoPresent: number;
  documentedInfoTotal: number;
  /** Competence register (clause 7.2). */
  competenceTotal: number;
  competenceMet: number;
  competenceWithEvidence: number;
  competenceGaps: number;
  competenceMetPct: number;
  /** Communication register (clause 7.4). */
  communicationActive: number;
  communicationPerformed: number;
  communicationCurrentPct: number;
  communicationOverdue: number;
  /** Awareness programme (clause 7.3). */
  awarenessActive: number;
  awarenessAvgCompletionPct: number;
  awarenessCoversAllTopics: boolean;
  awarenessOverdue: number;
  /** Legal & regulatory requirements register (Annex A 5.31). */
  legalTotal: number;
  legalAddressed: number;
  legalGaps: number;
  legalAddressedPct: number;
  legalOverdueReviews: number;
  /** Interested parties register (clause 4.2). */
  partiesActive: number;
  partiesAddressed: number;
  partiesAddressedPct: number;
  partiesOverdueReviews: number;
  /** Context & issues register (clause 4.1). */
  contextLive: number;
  contextInternal: number;
  contextExternal: number;
  contextThreats: number;
  contextOpportunities: number;
  contextAddressedPct: number;
  contextOverdueReviews: number;
  contextBalanced: boolean;
  /** Roles, responsibilities & authorities register (clause 5.3). */
  rolesActive: number;
  rolesAssigned: number;
  rolesAssignedPct: number;
  rolesUnassigned: number;
  rolesOverdueReviews: number;
  rolesConformanceAssigned: boolean;
  rolesPerformanceAssigned: boolean;
  rolesMandatoryCovered: boolean;
  /** Continual improvement / OFI log (clause 10.1). */
  improvementTotal: number;
  improvementOpen: number;
  improvementImplemented: number;
  improvementImplementedPct: number;
  improvementOverdue: number;
  /** ISMS change log (clause 6.3). */
  changesTotal: number;
  changesOpen: number;
  changesImplemented: number;
  changesAssessedPct: number;
  /** Mock Stage 2 audit rehearsal (clause 9.2). */
  mockAuditStarted: boolean;
  mockAuditOverall: number;
  mockAuditAnswered: number;
  mockAuditTotal: number;
  mockAuditGaps: number;
  mockAuditWeakest: string | null;
  /** SoA version snapshots (controlled document — clause 7.5). */
  soaSnapshots: number;
  soaSnapshotLatest: string | null;
  /** ISMS scope statement (clause 4.3). */
  scopeStatementPresent: boolean;
  scopeStatementApproved: boolean;
  scopeStatementText: string;
  /** ISMS Manual (clause 7.5 apex document) — assemblable when scope + a policy exist. */
  ismsManualReady: boolean;
};

const iso = (d: Date | null | undefined) =>
  d ? d.toISOString().slice(0, 10) : null;

export async function getIsoPackSummary(
  orgId: string,
): Promise<IsoPackSummary | null> {
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) return null;

  const now = new Date();
  const [
    workspace,
    cert,
    audits,
    reviews,
    obligations,
    external,
    soaEntries,
    evidenceRows,
    riskItems,
    measurementCount,
  ] = await Promise.all([
    getIsoWorkspace(orgId),
    prisma.isoCertification.findUnique({ where: { orgId } }),
    prisma.isoAudit.findMany({
      where: { orgId },
      include: { findings: true },
    }),
    prisma.isoManagementReview.findMany({
      where: { orgId },
      include: { items: { select: { kind: true, status: true } } },
    }),
    prisma.isoObligation.findMany({ where: { orgId } }),
    prisma.auditFinding.findMany({
      where: { orgId, framework: "iso_27001" },
      select: {
        id: true,
        controlCode: true,
        severity: true,
        status: true,
        title: true,
        detail: true,
        createdAt: true,
      },
    }),
    prisma.isoSoaEntry.findMany({
      where: { orgId },
      select: { controlCode: true, applicable: true, owner: true },
    }),
    prisma.isoControlEvidence.findMany({
      where: { orgId },
      select: { controlCode: true, validUntil: true },
    }),
    prisma.isoRiskItem.findMany({
      where: { orgId },
      select: {
        id: true,
        title: true,
        likelihood: true,
        impact: true,
        treatment: true,
        status: true,
        controlCodes: true,
        residualLikelihood: true,
        residualImpact: true,
      },
    }),
    prisma.isoMeasurement.count({ where: { orgId } }),
  ]);
  const policy = await getIsoPolicyRegister(orgId, now);
  const remediation = remediationRollup(
    await prisma.isoRemediationTask.findMany({
      where: { orgId },
      select: { status: true, dueDate: true },
    }),
    now,
  );
  const mockAudit = simulatorScore(
    await prisma.isoAuditSimResponse.findMany({
      where: { orgId },
      select: { questionId: true, status: true },
    }),
  );
  const snapshots = await prisma.isoSoaSnapshot.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });
  const scopeStmt = await prisma.isoScopeStatement.findUnique({
    where: { orgId },
    select: { content: true, status: true },
  });

  const ar = auditRollup(
    audits.map((a) => ({
      status: a.status,
      findings: a.findings.map((f) => ({ type: f.type, status: f.status })),
    })),
  );
  const rr = reviewRollup(reviews.map((r) => ({ items: r.items })));
  const or = obligationRollup(
    obligations.map((o) => ({
      dueDate: o.dueDate,
      completedAt: o.completedAt,
      cadence: o.cadence,
    })),
    now,
  );
  const capa = capaRollup(
    buildCapaLog(
      audits.flatMap((a) => a.findings),
      external,
      now,
    ),
  );

  // Evidence coverage + freshness + ownership over the applicable controls.
  const soaByCode = new Map(soaEntries.map((e) => [e.controlCode, e]));
  const applicableCodes = ISO_27001_ANNEX_A.filter(
    (c) => soaByCode.get(c.code)?.applicable ?? true,
  ).map((c) => c.code);
  const cov = evidenceCoverage(
    applicableCodes,
    new Set(evidenceRows.map((e) => e.controlCode)),
  );
  const staleEvidence = freshnessRollup(evidenceRows, now).stale;
  const ownedControls = applicableCodes.filter((code) =>
    (soaByCode.get(code)?.owner ?? "").trim(),
  ).length;

  // Risk ⇄ control traceability (reuses the same pure rollup as the page).
  const trace = buildRiskControlTraceability(
    riskItems,
    soaEntries.map((e) => ({
      controlCode: e.controlCode,
      applicable: e.applicable,
    })),
  );
  const stage1 = workspace.stage1;
  const heat = riskHeatMap(riskItems);
  const burndown = burndownSeries(
    (
      await prisma.isoRiskSnapshot.findMany({
        where: { orgId },
        orderBy: { capturedAt: "asc" },
        take: 24,
      })
    ).map((s) => ({
      capturedAt: s.capturedAt.toISOString(),
      openTotal: s.openTotal,
      untreated: s.untreated,
      low: s.low,
      medium: s.medium,
      high: s.high,
      critical: s.critical,
      residualRecorded: s.residualRecorded,
      residualAccepted: s.residualAccepted,
    })),
  );

  return {
    readinessOverall: workspace.readiness.overall,
    readinessBand:
      BAND_LABEL[workspace.readiness.band] ?? workspace.readiness.band,
    soaCompletenessPct: workspace.soa.completenessPct,
    implementedPct: workspace.soa.implementedPct,
    soaImplemented: workspace.soa.implemented,
    soaApplicable: workspace.soa.applicable,
    clausePct: workspace.clausePct,
    riskCoveragePct: workspace.risk.coveragePct ?? 0,
    riskOpen: workspace.risk.open,
    auditsClosed: ar.closedAudits,
    auditsOpen: ar.openAudits,
    openFindings: ar.openFindings,
    reviewsHeld: rr.total,
    openReviewActions: rr.openActions,
    openNonconformities: capa.open,
    openMajorNonconformities: capa.majorOpen,
    certStage: cert?.stage ?? "preparation",
    certBody: cert?.certBody ?? null,
    certNumber: cert?.certNumber ?? null,
    expiresAt: iso(cert?.expiresAt ?? null),
    nextAuditDate: iso(cert?.nextAuditDate ?? null),
    obligationsOverdue: or.overdue,
    obligationsDue: or.due,
    evidenceWithEvidence: cov.withEvidence,
    evidenceApplicable: cov.applicable,
    evidencePct: cov.pct,
    staleEvidence,
    ownedControls,
    byTheme: workspace.soa.byTheme.map((t) => ({
      label: t.label,
      implemented: t.implemented,
      applicable: t.applicable,
    })),
    stage1Passed: stage1.passed,
    stage1Total: stage1.total,
    stage1Ready: stage1.ready,
    stage1Blockers: stage1.items
      .filter((i) => i.status === "fail")
      .map((i) => i.label),
    stage2Passed: workspace.stage2.passed,
    stage2Total: workspace.stage2.total,
    stage2Ready: workspace.stage2.ready,
    stage2Blockers: workspace.stage2.items
      .filter((i) => i.status === "fail")
      .map((i) => i.label),
    controlRiskCoveragePct: trace.kpis.controlRiskCoveragePct,
    controlsWithRisk: trace.kpis.controlsWithRisk,
    controlsWithoutRisk: trace.controlsWithoutRisk.length,
    untreatedRisks: trace.kpis.untreatedRisks,
    riskActiveScored: heat.inherent.placed,
    riskInherentCritical: heat.inherent.byBand.critical,
    riskInherentHigh: heat.inherent.byBand.high,
    riskInherentMedium: heat.inherent.byBand.medium,
    riskInherentLow: heat.inherent.byBand.low,
    riskResidualRecorded: heat.residual.placed,
    riskBandImproved: heat.movement.improved,
    riskBandUnchanged: heat.movement.unchanged,
    riskBandWorsened: heat.movement.worsened,
    riskResidualMissing: heat.residualMissing,
    riskBurndownSnapshots: burndown.count,
    riskBurndownElevated: burndown.latest?.elevated ?? 0,
    riskBurndownDelta: burndown.elevatedDelta,
    riskBurndownDirection: burndown.direction,
    assetsTotal: workspace.assets.total,
    assetsActive: workspace.assets.active,
    assetsSensitive: workspace.assets.sensitive,
    assetsOwned: workspace.assets.owned,
    assetsOwnedPct: workspace.assets.ownedPct,
    assetsUnowned: workspace.assets.unowned,
    suppliersActive: workspace.suppliers.active,
    suppliersCritical: workspace.suppliers.critical,
    suppliersSensitive: workspace.suppliers.sensitive,
    suppliersWithAgreement: workspace.suppliers.withAgreement,
    suppliersAgreementPct: workspace.suppliers.agreementPct,
    suppliersWithoutAgreement: workspace.suppliers.withoutAgreement,
    suppliersOverdueReviews: workspace.suppliers.overdueReviews,
    continuityActive: workspace.continuity.active,
    continuityCritical: workspace.continuity.critical,
    continuityTested: workspace.continuity.tested,
    continuityUntested: workspace.continuity.untested,
    continuityTestedPct: workspace.continuity.testedPct,
    continuityOverdueTests: workspace.continuity.overdueTests,
    vulnOpen: workspace.vulnerabilities.open,
    vulnOpenElevated: workspace.vulnerabilities.openElevated,
    vulnOverdue: workspace.vulnerabilities.overdue,
    vulnResolvedPct: workspace.vulnerabilities.resolvedPct,
    vulnOpenBackups: workspace.vulnerabilities.openBackups,
    accessReviewsTotal: workspace.accessReviews.total,
    accessReviewsOpen: workspace.accessReviews.open,
    accessReviewsOverdue: workspace.accessReviews.overdue,
    accessReviewsCompletedPct: workspace.accessReviews.completedPct,
    accessRevoked: workspace.accessReviews.accessRevoked,
    objectivesTotal: workspace.objectives.total,
    objectivesActive: workspace.objectives.active,
    objectivesMeasurable: workspace.objectives.measurable,
    objectivesAchieved: workspace.objectives.achieved,
    objectivesAvgProgressPct: workspace.objectives.avgProgressPct,
    objectivesOverdue: workspace.objectives.overdue,
    measuresActive: workspace.monitoring.active,
    measuresWithResult: workspace.monitoring.withResult,
    measuresWithMethod: workspace.monitoring.withMethod,
    measuresCurrentPct: workspace.monitoring.currentPct,
    measuresOverdue: workspace.monitoring.overdue,
    measurementsRecorded: measurementCount,
    policiesTotal: policy.summary.total,
    policiesInPlace: policy.summary.inPlace,
    policiesApproved: policy.summary.approved,
    policiesCoverage: policy.summary.coverage,
    policiesReviewOverdue: policy.summary.reviewOverdue,
    remediationTotal: remediation.total,
    remediationOpen: remediation.todo + remediation.inProgress,
    remediationDone: remediation.done,
    remediationOverdue: remediation.overdue,
    remediationDonePct: remediation.donePct,
    documentedInfoPresent: workspace.documentedInfo.present,
    documentedInfoTotal: workspace.documentedInfo.total,
    competenceTotal: workspace.competence.total,
    competenceMet: workspace.competence.met,
    competenceWithEvidence: workspace.competence.withEvidence,
    competenceGaps: workspace.competence.gaps,
    competenceMetPct: workspace.competence.metPct,
    communicationActive: workspace.communication.active,
    communicationPerformed: workspace.communication.performed,
    communicationCurrentPct: workspace.communication.currentPct,
    communicationOverdue: workspace.communication.overdue,
    awarenessActive: workspace.awareness.active,
    awarenessAvgCompletionPct: workspace.awareness.avgCompletionPct,
    awarenessCoversAllTopics: workspace.awareness.coversAllTopics,
    awarenessOverdue: workspace.awareness.overdue,
    legalTotal: workspace.legal.total,
    legalAddressed: workspace.legal.addressed,
    legalGaps: workspace.legal.gaps,
    legalAddressedPct: workspace.legal.addressedPct,
    legalOverdueReviews: workspace.legal.overdueReviews,
    partiesActive: workspace.parties.active,
    partiesAddressed: workspace.parties.addressed,
    partiesAddressedPct: workspace.parties.addressedPct,
    partiesOverdueReviews: workspace.parties.overdueReviews,
    contextLive: workspace.context.live,
    contextInternal: workspace.context.internal,
    contextExternal: workspace.context.external,
    contextThreats: workspace.context.threats,
    contextOpportunities: workspace.context.opportunities,
    contextAddressedPct: workspace.context.addressedPct,
    contextOverdueReviews: workspace.context.overdueReviews,
    contextBalanced: workspace.context.balanced,
    rolesActive: workspace.roles.active,
    rolesAssigned: workspace.roles.assigned,
    rolesAssignedPct: workspace.roles.assignedPct,
    rolesUnassigned: workspace.roles.unassigned,
    rolesOverdueReviews: workspace.roles.overdueReviews,
    rolesConformanceAssigned: workspace.roles.conformanceAssigned,
    rolesPerformanceAssigned: workspace.roles.performanceAssigned,
    rolesMandatoryCovered: workspace.roles.mandatoryCovered,
    improvementTotal: workspace.improvement.total,
    improvementOpen: workspace.improvement.open,
    improvementImplemented: workspace.improvement.implemented,
    improvementImplementedPct: workspace.improvement.implementedPct,
    improvementOverdue: workspace.improvement.overdue,
    changesTotal: workspace.changes.total,
    changesOpen: workspace.changes.open,
    changesImplemented: workspace.changes.implemented,
    changesAssessedPct: workspace.changes.assessedPct,
    mockAuditStarted: mockAudit.started,
    mockAuditOverall: mockAudit.overall,
    mockAuditAnswered: mockAudit.answered,
    mockAuditTotal: mockAudit.total,
    mockAuditGaps: mockAudit.gaps,
    mockAuditWeakest: mockAudit.weakest[0]?.label ?? null,
    soaSnapshots: snapshots.length,
    soaSnapshotLatest: iso(snapshots[0]?.createdAt),
    scopeStatementPresent: !!scopeStmt?.content?.trim(),
    scopeStatementApproved: scopeStmt?.status === "approved",
    scopeStatementText: scopeStmt?.content ?? "",
    ismsManualReady:
      !!scopeStmt?.content?.trim() && policy.summary.approved > 0,
  };
}
