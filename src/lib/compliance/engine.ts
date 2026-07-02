import { prisma } from "@/lib/prisma";
import type { CompanyProfile } from "@prisma/client";
import {
  classifyOrg,
  selectControls,
  scoreAssessment,
  computeBlocked,
  estimate,
  highPriorityGapCount,
  type EngineControl,
  type EngineItem,
  type ProfileFlags,
} from "@/lib/assessment";

// ── Prisma ↔ engine mapping ──────────────────────────────────

export function profileToFlags(profile: CompanyProfile): ProfileFlags {
  return {
    govtEntity: profile.govtEntity,
    likelySDF: profile.likelySDF,
    usesProcessors: profile.usesProcessors,
    crossBorder: profile.crossBorder,
    doesMarketing: profile.doesMarketing,
    processesChildren: profile.processesChildren,
    processesEmployees: profile.processesEmployees,
    rbiRegulated: profile.rbiRegulated,
    sebiRegulated: profile.sebiRegulated,
    irdaiRegulated: profile.irdaiRegulated,
    telecom: profile.telecom,
    healthcare: profile.healthcare,
    customerType:
      (profile.customerType as ProfileFlags["customerType"]) ?? "B2C",
  };
}

/** Load the full control library in the engine's shape (framework keys + deps). */
export async function loadEngineControls(): Promise<EngineControl[]> {
  const controls = await prisma.universalControl.findMany({
    include: {
      mappings: { include: { framework: { select: { key: true } } } },
      dependsOn: { include: { dependsOn: { select: { code: true } } } },
    },
  });
  return controls.map((c) => ({
    id: c.id,
    code: c.code,
    category: c.category,
    title: c.title,
    riskWeight: c.riskWeight,
    applicabilityRules:
      c.applicabilityRules as EngineControl["applicabilityRules"],
    owner: c.owner,
    frameworkIds: c.mappings.map((m) => m.framework.key),
    dependsOn: c.dependsOn.map((d) => d.dependsOn.code),
  }));
}

// ── Assessment creation ──────────────────────────────────────

export type ScopeInput = {
  departments: string[];
  dataCategories: string[];
  processingActivities: string[];
  thirdPartyTypes: string[];
};

/**
 * Run the rule engine and persist a new assessment: classification, scope,
 * selected controls' items (one per question), initial framework scores, then a
 * full recompute. Returns the new assessment id.
 */
export async function createAssessment(
  orgId: string,
  profileId: string,
  frameworkKeys: string[],
  scope: ScopeInput,
): Promise<string> {
  const profile = await prisma.companyProfile.findFirst({
    where: { id: profileId, orgId },
  });
  if (!profile) throw new Error("profile-not-found");

  const flags = profileToFlags(profile);
  const classification = classifyOrg(flags);
  const controls = await loadEngineControls();
  const selected = selectControls(controls, flags, frameworkKeys);

  // Questions for the selected controls, in control + question order.
  const questions = await prisma.controlQuestion.findMany({
    where: { universalControlId: { in: selected.map((c) => c.id) } },
    orderBy: [{ universalControlId: "asc" }, { order: "asc" }],
    select: { id: true, universalControlId: true },
  });

  const assessment = await prisma.assessment.create({
    data: {
      orgId,
      companyProfileId: profile.id,
      frameworkIds: frameworkKeys,
      status: "in_progress",
      classification: {
        create: {
          role: classification.role,
          rationale: classification.rationale,
        },
      },
      scope: {
        create: {
          departments: scope.departments,
          dataCategories: scope.dataCategories,
          processingActivities: scope.processingActivities,
          thirdPartyTypes: scope.thirdPartyTypes,
        },
      },
    },
  });

  await prisma.assessmentItem.createMany({
    data: questions.map((q, i) => ({
      assessmentId: assessment.id,
      universalControlId: q.universalControlId,
      controlQuestionId: q.id,
      applicable: true,
      status: "not_implemented" as const,
      order: i,
    })),
  });

  // Initial per-framework score rows (mapped key → Framework.id).
  const frameworks = await prisma.framework.findMany({
    where: { key: { in: frameworkKeys } },
    select: { id: true, key: true },
  });
  await prisma.frameworkScore.createMany({
    data: frameworks.map((f) => ({
      assessmentId: assessment.id,
      frameworkId: f.id,
    })),
  });

  await recomputeAssessment(assessment.id);
  return assessment.id;
}

// ── Scope reconciliation (new/removed controls) ──────────────
// Markers stamped on items so later phases (banner, regwatch link) can find
// what changed without a schema migration.
export const RECONCILE_ADDED = "regulatory-update";
export const RECONCILE_REMOVED = "out-of-scope";

export type ReconcileResult = { added: number; removed: number };

/**
 * Bring an existing assessment back in line with the current control library +
 * the org's profile-driven scope. New in-scope controls (e.g. a regulator just
 * added a standard, reseeded) get appended as open items; controls that fell
 * out of scope are marked inapplicable — NOT deleted — so answered work and
 * evidence survive in the audit trail. Existing answers are never touched.
 * Idempotent: a no-op once an assessment already matches the catalog.
 *
 * Mirrors the SEBI reconciler (reconcileSebiAssessmentScope) but for the core
 * DPDP/ISO/RBI engine, and soft-removes instead of hard-deleting.
 */
export async function reconcileAssessmentScope(
  assessmentId: string,
): Promise<ReconcileResult> {
  const assessment = await prisma.assessment.findUnique({
    where: { id: assessmentId },
    select: { id: true, frameworkIds: true, companyProfile: true },
  });
  if (!assessment?.companyProfile) return { added: 0, removed: 0 };

  const flags = profileToFlags(assessment.companyProfile);
  const controls = await loadEngineControls();
  const inScope = selectControls(controls, flags, assessment.frameworkIds);
  const inScopeIds = new Set(inScope.map((c) => c.id));

  const existing = await prisma.assessmentItem.findMany({
    where: { assessmentId },
    select: {
      id: true,
      universalControlId: true,
      controlQuestionId: true,
      applicable: true,
      order: true,
    },
  });
  const existingQ = new Set(existing.map((i) => i.controlQuestionId));

  // New controls (or new questions on an in-scope control) → append as open.
  const newQuestions = await prisma.controlQuestion.findMany({
    where: {
      universalControlId: { in: inScope.map((c) => c.id) },
      id: { notIn: existing.map((i) => i.controlQuestionId) },
    },
    orderBy: [{ universalControlId: "asc" }, { order: "asc" }],
    select: { id: true, universalControlId: true },
  });
  const toAdd = newQuestions.filter((q) => !existingQ.has(q.id));

  // Controls that left scope and are still marked applicable → soft-remove.
  const toRemove = existing.filter(
    (i) => i.applicable && !inScopeIds.has(i.universalControlId),
  );
  // A previously-removed control that came back into scope → re-activate.
  const toRestore = existing.filter(
    (i) => !i.applicable && inScopeIds.has(i.universalControlId),
  );

  if (toAdd.length === 0 && toRemove.length === 0 && toRestore.length === 0) {
    return { added: 0, removed: 0 };
  }

  if (toAdd.length > 0) {
    let order = existing.reduce((m, i) => Math.max(m, i.order), -1) + 1;
    await prisma.assessmentItem.createMany({
      data: toAdd.map((q) => ({
        assessmentId,
        universalControlId: q.universalControlId,
        controlQuestionId: q.id,
        applicable: true,
        applicabilityReason: RECONCILE_ADDED,
        status: "not_implemented" as const,
        order: order++,
      })),
    });
  }
  if (toRemove.length > 0) {
    await prisma.assessmentItem.updateMany({
      where: { id: { in: toRemove.map((i) => i.id) } },
      data: { applicable: false, applicabilityReason: RECONCILE_REMOVED },
    });
  }
  if (toRestore.length > 0) {
    await prisma.assessmentItem.updateMany({
      where: { id: { in: toRestore.map((i) => i.id) } },
      data: { applicable: true, applicabilityReason: RECONCILE_ADDED },
    });
  }

  await recomputeAssessment(assessmentId);
  return {
    added: toAdd.length + toRestore.length,
    removed: toRemove.length,
  };
}

/** Read-only score (per-category etc.) for an assessment, without persisting. */
export async function scoreForAssessment(assessmentId: string) {
  const assessment = await prisma.assessment.findUnique({
    where: { id: assessmentId },
    select: { frameworkIds: true },
  });
  if (!assessment) return null;
  const dbItems = await prisma.assessmentItem.findMany({
    where: { assessmentId },
    select: { universalControlId: true, status: true, applicable: true },
  });
  const controlIds = [...new Set(dbItems.map((i) => i.universalControlId))];
  const controls = (await loadEngineControls()).filter((c) =>
    controlIds.includes(c.id),
  );
  const items: EngineItem[] = dbItems.map((i) => ({
    controlId: i.universalControlId,
    status: i.status,
    applicable: i.applicable,
  }));
  return scoreAssessment(controls, items, assessment.frameworkIds);
}

// ── Recompute (scores, blocking, estimator) ──────────────────

export async function recomputeAssessment(assessmentId: string) {
  const assessment = await prisma.assessment.findUnique({
    where: { id: assessmentId },
    select: { id: true, frameworkIds: true },
  });
  if (!assessment) throw new Error("assessment-not-found");

  const dbItems = await prisma.assessmentItem.findMany({
    where: { assessmentId },
    select: {
      id: true,
      universalControlId: true,
      status: true,
      applicable: true,
    },
  });
  const controlIds = [...new Set(dbItems.map((i) => i.universalControlId))];
  const allControls = await loadEngineControls();
  const controls = allControls.filter((c) => controlIds.includes(c.id));

  const items: EngineItem[] = dbItems.map((i) => ({
    controlId: i.universalControlId,
    status: i.status,
    applicable: i.applicable,
  }));

  const score = scoreAssessment(controls, items, assessment.frameworkIds);
  const blocked = computeBlocked(controls, items);
  const hpg = highPriorityGapCount(controls, items);
  const est = estimate({
    readinessScore: score.readinessScore,
    openGaps: score.openGaps,
    highPriorityGaps: hpg,
  });

  // Persist blocked flags per item (by control).
  const blockedControlIds = controls
    .filter((c) => blocked.get(c.id)?.blocked)
    .map((c) => c.id);
  await prisma.assessmentItem.updateMany({
    where: { assessmentId, universalControlId: { in: blockedControlIds } },
    data: { blocked: true },
  });
  await prisma.assessmentItem.updateMany({
    where: {
      assessmentId,
      universalControlId: {
        notIn: blockedControlIds.length ? blockedControlIds : ["__none__"],
      },
    },
    data: { blocked: false },
  });
  const blockedCount = await prisma.assessmentItem.count({
    where: { assessmentId, blocked: true },
  });

  // Persist per-framework scores (key → Framework.id).
  const frameworks = await prisma.framework.findMany({
    where: { key: { in: assessment.frameworkIds } },
    select: { id: true, key: true },
  });
  const keyToId = new Map(frameworks.map((f) => [f.key, f.id]));
  for (const fs of score.perFramework) {
    const fid = keyToId.get(fs.frameworkId);
    if (!fid) continue;
    await prisma.frameworkScore.upsert({
      where: {
        assessmentId_frameworkId: { assessmentId, frameworkId: fid },
      },
      update: { score: fs.score, maturityLevel: fs.maturityLevel },
      create: {
        assessmentId,
        frameworkId: fid,
        score: fs.score,
        maturityLevel: fs.maturityLevel,
      },
    });
  }

  await prisma.assessment.update({
    where: { id: assessmentId },
    data: {
      overallScore: score.overall,
      readinessScore: score.readinessScore,
      maturityLevel: score.maturityLevel,
      blockedCount,
      estimatedDays: est.estimatedDays,
      effortLevel: est.effort,
      budgetBand: est.budgetBand,
    },
  });

  return { score, est, blockedCount };
}
