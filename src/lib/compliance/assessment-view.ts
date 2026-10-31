import {
  getAssessmentForOrg,
  groupByControl,
  getBlockedMap,
  getActionPlan,
} from "@/lib/compliance/queries";
import { aiEnabled } from "@/lib/ai";
import { hasPlanFeature } from "@/lib/billing";

/**
 * Build the view-model the assessment checklist UI (`AssessmentView`) renders.
 * Shared by the generic `/compliance/[id]` page and the SEBI workspace's
 * in-place assessment page (so the SEBI assessment stays under `/sebi` and keeps
 * the SEBI sidebar). Returns null when the assessment isn't found for the org.
 */
export async function buildAssessmentView(id: string, orgId: string) {
  const assessment = await getAssessmentForOrg(id, orgId);
  if (!assessment) return null;

  const aiEntitled = aiEnabled && (await hasPlanFeature(orgId, "ai"));
  const approvalsEntitled = await hasPlanFeature(orgId, "approvals");

  const grouped = groupByControl(assessment);
  const blockedMap = await getBlockedMap(assessment);
  const actionPlan = await getActionPlan(assessment.id);

  const byCategory = new Map<string, typeof grouped>();
  for (const g of grouped) {
    const arr = byCategory.get(g.control.category) ?? [];
    arr.push(g);
    byCategory.set(g.control.category, arr);
  }

  // Only applicable items are assessed: controls soft-removed from scope (or
  // informational Act sections) must not appear in the checklist or inflate
  // the question counts — scoring already excludes them.
  const categories = [...byCategory.entries()]
    .map(([name, controls]) => ({
      name,
      controls: controls.filter((g) => g.items.some((it) => it.applicable)),
    }))
    .filter((c) => c.controls.length > 0)
    .map(({ name, controls }) => ({
      name,
      controls: controls.map((g) => {
        const blk = blockedMap.get(g.control.id);
        return {
          id: g.control.id,
          code: g.control.code,
          title: g.control.title,
          description: g.control.description,
          riskWeight: g.control.riskWeight,
          owner: g.control.owner,
          reference: g.control.mappings[0]?.reference ?? null,
          penalty: g.control.mappings[0]?.penaltyExposure ?? null,
          blocked: blk?.blocked ?? false,
          blockedBy: blk?.blockedBy ?? [],
          recommendation:
            g.items.find((it) => it.recommendation)?.recommendation ?? null,
          guidance: g.items.find((it) => it.guidance)?.guidance ?? null,
          items: g.items
            .filter((it) => it.applicable)
            .map((it) => ({
              id: it.id,
              text: it.question.text,
              helpText: it.question.helpText,
              evidenceRequired: it.question.evidenceRequired,
              status: it.status,
              answered: it.answeredAt !== null,
              notes: it.notes,
              evidence: it.evidence.map((e) => ({
                id: e.id,
                kind: e.kind,
                url: e.url,
                fileName: e.fileName,
                status: e.status,
              })),
            })),
        };
      }),
    }));

  const roadmap = Array.isArray(assessment.roadmap)
    ? (assessment.roadmap as unknown as {
        phase: number;
        title: string;
        focus: string;
        controlCodes: string[];
      }[])
    : null;

  return {
    id: assessment.id,
    readinessScore: assessment.readinessScore,
    overall: assessment.overallScore,
    maturityLevel: assessment.maturityLevel,
    blockedCount: assessment.blockedCount,
    estimatedDays: assessment.estimatedDays,
    effortLevel: assessment.effortLevel,
    budgetBand: assessment.budgetBand,
    aiGenerated: assessment.items.some((i) => i.aiGenerated),
    executiveSummary: assessment.executiveSummary ?? null,
    roadmap,
    aiEntitled,
    approvalsEntitled,
    companyName: assessment.companyProfile.name,
    classification: assessment.classification
      ? {
          role: assessment.classification.role,
          rationale: assessment.classification.rationale,
        }
      : null,
    scope: assessment.scope
      ? {
          departments: assessment.scope.departments,
          dataCategories: assessment.scope.dataCategories,
          processingActivities: assessment.scope.processingActivities,
          thirdPartyTypes: assessment.scope.thirdPartyTypes,
        }
      : null,
    frameworks: assessment.frameworkScores.map((fs) => ({
      key: fs.framework.key,
      name: fs.framework.name,
      score: fs.score,
      maturityLevel: fs.maturityLevel,
    })),
    categories,
    actionPlan,
  };
}
