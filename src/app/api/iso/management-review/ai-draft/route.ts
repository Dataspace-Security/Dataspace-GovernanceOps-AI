import { NextResponse } from "next/server";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { getIsoPackSummary } from "@/lib/iso/pack";
import { draftManagementReviewPack } from "@/lib/iso/ai";
import { writeAudit } from "@/lib/audit";
import { hasPlanFeature } from "@/lib/billing";

/**
 * Draft the clause 9.3 management-review input pack, grounded in the org's live
 * ISMS metrics. AI prose when a key is configured; deterministic fallback
 * otherwise. The user reviews before recording the meeting minutes.
 */
export async function POST() {
  const { user, orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const pack = await getIsoPackSummary(orgId);
  if (!pack) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { sections, ai } = await draftManagementReviewPack({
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
  });

  await writeAudit(user.id, "iso.management_review.ai_draft", orgId, {
    orgId,
    ai,
  });
  return NextResponse.json({ sections, ai });
}
