import { NextResponse } from "next/server";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { getIsoWorkspace } from "@/lib/iso/queries";
import { getIsoConformance } from "@/lib/iso/assessment";
import { getIsoPackSummary } from "@/lib/iso/pack";
import { buildIsoReportPdf } from "@/lib/iso/report-pdf";
import { buildManagementReviewInputs } from "@/lib/iso/management-review-pack";
import { BAND_LABEL } from "@/lib/iso/readiness";
import { writeAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

/** Standalone ISO/IEC 27001 ISMS readiness report (PDF). Entitlement-gated. */
export async function GET() {
  const { user, orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return NextResponse.json(
      { error: "ISO/IEC 27001 is not part of your plan." },
      { status: 403 },
    );
  }

  const [org, workspace, conformance, pack] = await Promise.all([
    prisma.organization.findUnique({
      where: { id: orgId },
      select: { name: true },
    }),
    getIsoWorkspace(orgId),
    getIsoConformance(orgId),
    getIsoPackSummary(orgId),
  ]);

  // Deterministic clause-9.3 input pack (grounded in pack metrics; no LLM in the
  // PDF path so the report stays reproducible).
  const managementReviewInputs = pack
    ? buildManagementReviewInputs({
        readinessOverall: pack.readinessOverall,
        readinessBand: pack.readinessBand,
        stage1Passed: pack.stage1Passed,
        stage1Total: pack.stage1Total,
        stage1Ready: pack.stage1Ready,
        stage2Passed: pack.stage2Passed,
        stage2Total: pack.stage2Total,
        stage2Ready: pack.stage2Ready,
        soaCompletenessPct: pack.soaCompletenessPct,
        implementedPct: pack.implementedPct,
        clausePct: pack.clausePct,
        riskOpen: pack.riskOpen,
        untreatedRisks: pack.untreatedRisks,
        riskTreatmentCoveragePct: pack.riskCoveragePct,
        controlsWithoutRisk: pack.controlsWithoutRisk,
        openNonconformities: pack.openNonconformities,
        openMajorNonconformities: pack.openMajorNonconformities,
        auditsClosed: pack.auditsClosed,
        auditsOpen: pack.auditsOpen,
        openFindings: pack.openFindings,
        reviewsHeld: pack.reviewsHeld,
        openReviewActions: pack.openReviewActions,
        evidencePct: pack.evidencePct,
        staleEvidence: pack.staleEvidence,
        ownedControls: pack.ownedControls,
        evidenceApplicable: pack.evidenceApplicable,
        obligationsOverdue: pack.obligationsOverdue,
        obligationsDue: pack.obligationsDue,
        objectivesActive: pack.objectivesActive,
        objectivesMeasurable: pack.objectivesMeasurable,
        objectivesAchieved: pack.objectivesAchieved,
        objectivesAvgProgressPct: pack.objectivesAvgProgressPct,
        objectivesOverdue: pack.objectivesOverdue,
        measuresActive: pack.measuresActive,
        measuresWithResult: pack.measuresWithResult,
        measuresCurrentPct: pack.measuresCurrentPct,
        measuresOverdue: pack.measuresOverdue,
      }).map((s) => ({ label: s.label, narrative: s.narrative }))
    : [];

  const pdf = await buildIsoReportPdf({
    org: org?.name ?? "Organisation",
    generatedAt: new Date().toISOString(),
    readinessOverall: workspace.readiness.overall,
    readinessBand:
      BAND_LABEL[workspace.readiness.band] ?? workspace.readiness.band,
    soaCompletenessPct: workspace.soa.completenessPct,
    implementedPct: workspace.soa.implementedPct,
    soaImplemented: workspace.soa.implemented,
    soaApplicable: workspace.soa.applicable,
    clausePct: workspace.clausePct,
    riskCoveragePct: workspace.risk.coveragePct ?? 0,
    certStage: pack?.certStage ?? workspace.certStage,
    certBody: pack?.certBody ?? null,
    certNumber: pack?.certNumber ?? null,
    expiresAt: pack?.expiresAt ?? null,
    nextAuditDate: pack?.nextAuditDate ?? null,
    openNonconformities:
      pack?.openNonconformities ?? workspace.openNonconformities,
    openMajorNonconformities: pack?.openMajorNonconformities ?? 0,
    auditsClosed: pack?.auditsClosed ?? 0,
    reviewsHeld: pack?.reviewsHeld ?? 0,
    obligationsOverdue: pack?.obligationsOverdue ?? 0,
    evidencePct: pack?.evidencePct ?? 0,
    evidenceWithEvidence: pack?.evidenceWithEvidence ?? 0,
    evidenceApplicable: pack?.evidenceApplicable ?? workspace.soa.applicable,
    staleEvidence: pack?.staleEvidence ?? 0,
    ownedControls: pack?.ownedControls ?? 0,
    stage1Passed: pack?.stage1Passed ?? workspace.stage1.passed,
    stage1Total: pack?.stage1Total ?? workspace.stage1.total,
    stage1Ready: pack?.stage1Ready ?? workspace.stage1.ready,
    stage1Blockers:
      pack?.stage1Blockers ??
      workspace.stage1.items
        .filter((i) => i.status === "fail")
        .map((i) => i.label),
    stage2Passed: pack?.stage2Passed ?? workspace.stage2.passed,
    stage2Total: pack?.stage2Total ?? workspace.stage2.total,
    stage2Ready: pack?.stage2Ready ?? workspace.stage2.ready,
    stage2Blockers:
      pack?.stage2Blockers ??
      workspace.stage2.items
        .filter((i) => i.status === "fail")
        .map((i) => i.label),
    controlRiskCoveragePct: pack?.controlRiskCoveragePct ?? 0,
    controlsWithRisk: pack?.controlsWithRisk ?? 0,
    controlsWithoutRisk: pack?.controlsWithoutRisk ?? 0,
    untreatedRisks: pack?.untreatedRisks ?? workspace.risk.untreated,
    riskActiveScored: pack?.riskActiveScored ?? 0,
    riskInherentCritical: pack?.riskInherentCritical ?? 0,
    riskInherentHigh: pack?.riskInherentHigh ?? 0,
    riskInherentMedium: pack?.riskInherentMedium ?? 0,
    riskInherentLow: pack?.riskInherentLow ?? 0,
    riskResidualRecorded: pack?.riskResidualRecorded ?? 0,
    riskBandImproved: pack?.riskBandImproved ?? 0,
    riskBandUnchanged: pack?.riskBandUnchanged ?? 0,
    riskBandWorsened: pack?.riskBandWorsened ?? 0,
    riskResidualMissing: pack?.riskResidualMissing ?? 0,
    riskBurndownSnapshots: pack?.riskBurndownSnapshots ?? 0,
    riskBurndownElevated: pack?.riskBurndownElevated ?? 0,
    riskBurndownDelta: pack?.riskBurndownDelta ?? 0,
    riskBurndownDirection: pack?.riskBurndownDirection ?? "none",
    assetsTotal: pack?.assetsTotal ?? workspace.assets.total,
    assetsActive: pack?.assetsActive ?? workspace.assets.active,
    assetsSensitive: pack?.assetsSensitive ?? workspace.assets.sensitive,
    assetsOwned: pack?.assetsOwned ?? workspace.assets.owned,
    assetsOwnedPct: pack?.assetsOwnedPct ?? workspace.assets.ownedPct,
    assetsUnowned: pack?.assetsUnowned ?? workspace.assets.unowned,
    suppliersActive: pack?.suppliersActive ?? workspace.suppliers.active,
    suppliersCritical: pack?.suppliersCritical ?? workspace.suppliers.critical,
    suppliersSensitive:
      pack?.suppliersSensitive ?? workspace.suppliers.sensitive,
    suppliersWithAgreement:
      pack?.suppliersWithAgreement ?? workspace.suppliers.withAgreement,
    suppliersAgreementPct:
      pack?.suppliersAgreementPct ?? workspace.suppliers.agreementPct,
    suppliersWithoutAgreement:
      pack?.suppliersWithoutAgreement ?? workspace.suppliers.withoutAgreement,
    suppliersOverdueReviews:
      pack?.suppliersOverdueReviews ?? workspace.suppliers.overdueReviews,
    continuityActive: pack?.continuityActive ?? workspace.continuity.active,
    continuityCritical:
      pack?.continuityCritical ?? workspace.continuity.critical,
    continuityTested: pack?.continuityTested ?? workspace.continuity.tested,
    continuityUntested:
      pack?.continuityUntested ?? workspace.continuity.untested,
    continuityTestedPct:
      pack?.continuityTestedPct ?? workspace.continuity.testedPct,
    continuityOverdueTests:
      pack?.continuityOverdueTests ?? workspace.continuity.overdueTests,
    vulnOpen: pack?.vulnOpen ?? workspace.vulnerabilities.open,
    vulnOpenElevated:
      pack?.vulnOpenElevated ?? workspace.vulnerabilities.openElevated,
    vulnOverdue: pack?.vulnOverdue ?? workspace.vulnerabilities.overdue,
    vulnResolvedPct:
      pack?.vulnResolvedPct ?? workspace.vulnerabilities.resolvedPct,
    vulnOpenBackups:
      pack?.vulnOpenBackups ?? workspace.vulnerabilities.openBackups,
    accessReviewsTotal:
      pack?.accessReviewsTotal ?? workspace.accessReviews.total,
    accessReviewsOpen: pack?.accessReviewsOpen ?? workspace.accessReviews.open,
    accessReviewsOverdue:
      pack?.accessReviewsOverdue ?? workspace.accessReviews.overdue,
    accessReviewsCompletedPct:
      pack?.accessReviewsCompletedPct ?? workspace.accessReviews.completedPct,
    accessRevoked: pack?.accessRevoked ?? workspace.accessReviews.accessRevoked,
    objectivesActive: pack?.objectivesActive ?? workspace.objectives.active,
    objectivesMeasurable:
      pack?.objectivesMeasurable ?? workspace.objectives.measurable,
    objectivesAchieved:
      pack?.objectivesAchieved ?? workspace.objectives.achieved,
    objectivesAvgProgressPct:
      pack?.objectivesAvgProgressPct ?? workspace.objectives.avgProgressPct,
    objectivesOverdue: pack?.objectivesOverdue ?? workspace.objectives.overdue,
    measuresActive: pack?.measuresActive ?? workspace.monitoring.active,
    measuresWithResult:
      pack?.measuresWithResult ?? workspace.monitoring.withResult,
    measuresWithMethod:
      pack?.measuresWithMethod ?? workspace.monitoring.withMethod,
    measuresCurrentPct:
      pack?.measuresCurrentPct ?? workspace.monitoring.currentPct,
    measuresOverdue: pack?.measuresOverdue ?? workspace.monitoring.overdue,
    competenceTotal: pack?.competenceTotal ?? workspace.competence.total,
    competenceMet: pack?.competenceMet ?? workspace.competence.met,
    competenceWithEvidence:
      pack?.competenceWithEvidence ?? workspace.competence.withEvidence,
    competenceGaps: pack?.competenceGaps ?? workspace.competence.gaps,
    competenceMetPct: pack?.competenceMetPct ?? workspace.competence.metPct,
    communicationActive:
      pack?.communicationActive ?? workspace.communication.active,
    communicationPerformed:
      pack?.communicationPerformed ?? workspace.communication.performed,
    communicationCurrentPct:
      pack?.communicationCurrentPct ?? workspace.communication.currentPct,
    communicationOverdue:
      pack?.communicationOverdue ?? workspace.communication.overdue,
    awarenessActive: pack?.awarenessActive ?? workspace.awareness.active,
    awarenessAvgCompletionPct:
      pack?.awarenessAvgCompletionPct ?? workspace.awareness.avgCompletionPct,
    awarenessCoversAllTopics:
      pack?.awarenessCoversAllTopics ?? workspace.awareness.coversAllTopics,
    awarenessOverdue: pack?.awarenessOverdue ?? workspace.awareness.overdue,
    policiesTotal: pack?.policiesTotal ?? 0,
    policiesInPlace: pack?.policiesInPlace ?? 0,
    policiesApproved: pack?.policiesApproved ?? 0,
    policiesCoverage: pack?.policiesCoverage ?? 0,
    policiesReviewOverdue: pack?.policiesReviewOverdue ?? 0,
    legalTotal: pack?.legalTotal ?? workspace.legal.total,
    legalAddressed: pack?.legalAddressed ?? workspace.legal.addressed,
    legalGaps: pack?.legalGaps ?? workspace.legal.gaps,
    legalAddressedPct: pack?.legalAddressedPct ?? workspace.legal.addressedPct,
    legalOverdueReviews:
      pack?.legalOverdueReviews ?? workspace.legal.overdueReviews,
    partiesActive: pack?.partiesActive ?? workspace.parties.active,
    partiesAddressed: pack?.partiesAddressed ?? workspace.parties.addressed,
    partiesAddressedPct:
      pack?.partiesAddressedPct ?? workspace.parties.addressedPct,
    partiesOverdueReviews:
      pack?.partiesOverdueReviews ?? workspace.parties.overdueReviews,
    contextLive: pack?.contextLive ?? workspace.context.live,
    contextInternal: pack?.contextInternal ?? workspace.context.internal,
    contextExternal: pack?.contextExternal ?? workspace.context.external,
    contextThreats: pack?.contextThreats ?? workspace.context.threats,
    contextOpportunities:
      pack?.contextOpportunities ?? workspace.context.opportunities,
    contextAddressedPct:
      pack?.contextAddressedPct ?? workspace.context.addressedPct,
    contextOverdueReviews:
      pack?.contextOverdueReviews ?? workspace.context.overdueReviews,
    contextBalanced: pack?.contextBalanced ?? workspace.context.balanced,
    rolesActive: pack?.rolesActive ?? workspace.roles.active,
    rolesAssigned: pack?.rolesAssigned ?? workspace.roles.assigned,
    rolesAssignedPct: pack?.rolesAssignedPct ?? workspace.roles.assignedPct,
    rolesConformanceAssigned:
      pack?.rolesConformanceAssigned ?? workspace.roles.conformanceAssigned,
    rolesPerformanceAssigned:
      pack?.rolesPerformanceAssigned ?? workspace.roles.performanceAssigned,
    rolesMandatoryCovered:
      pack?.rolesMandatoryCovered ?? workspace.roles.mandatoryCovered,
    rolesOverdueReviews:
      pack?.rolesOverdueReviews ?? workspace.roles.overdueReviews,
    improvementTotal: pack?.improvementTotal ?? workspace.improvement.total,
    improvementOpen: pack?.improvementOpen ?? workspace.improvement.open,
    improvementImplemented:
      pack?.improvementImplemented ?? workspace.improvement.implemented,
    improvementImplementedPct:
      pack?.improvementImplementedPct ?? workspace.improvement.implementedPct,
    improvementOverdue:
      pack?.improvementOverdue ?? workspace.improvement.overdue,
    changesTotal: pack?.changesTotal ?? workspace.changes.total,
    changesOpen: pack?.changesOpen ?? workspace.changes.open,
    changesImplemented:
      pack?.changesImplemented ?? workspace.changes.implemented,
    changesAssessedPct:
      pack?.changesAssessedPct ?? workspace.changes.assessedPct,
    mockAuditStarted: pack?.mockAuditStarted ?? false,
    mockAuditOverall: pack?.mockAuditOverall ?? 0,
    mockAuditAnswered: pack?.mockAuditAnswered ?? 0,
    mockAuditTotal: pack?.mockAuditTotal ?? 0,
    mockAuditGaps: pack?.mockAuditGaps ?? 0,
    mockAuditWeakest: pack?.mockAuditWeakest ?? null,
    soaSnapshots: pack?.soaSnapshots ?? 0,
    soaSnapshotLatest: pack?.soaSnapshotLatest ?? null,
    scopeStatementPresent: pack?.scopeStatementPresent ?? false,
    scopeStatementApproved: pack?.scopeStatementApproved ?? false,
    scopeStatementText: pack?.scopeStatementText ?? "",
    documentedInfo: workspace.documentedInfo.items.map((d) => ({
      label: d.label,
      clause: d.clause,
      present: d.present,
    })),
    byTheme: workspace.soa.byTheme.map((t) => ({
      label: t.label,
      implemented: t.implemented,
      applicable: t.applicable,
    })),
    byClause: (conformance?.byClause ?? []).map((c) => ({
      label: c.label,
      pct: c.pct,
    })),
    managementReviewInputs,
  });

  await writeAudit(user.id, "iso.report.export", orgId, { orgId });
  return new NextResponse(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="iso-27001-readiness-report.pdf"`,
    },
  });
import { hasPlanFeature } from "@/lib/billing";
}
