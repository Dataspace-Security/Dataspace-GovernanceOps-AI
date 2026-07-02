/**
 * ISO/IEC 27001:2022 ISMS conformance assessment (Sprint 45, ISO-7).
 *
 * The ISO assessment is the existing assessment engine scoped to the
 * management-system clauses 4–10 — UniversalControl.code starting `ISO-CL.`,
 * mapped to the `iso_27001` framework. It produces the clause-conformance
 * picture for the /iso dashboard and Certification Readiness.
 *
 * Annex A controls (`ISO-A.*`) are deliberately NOT part of this assessment:
 * they are governed by the Statement of Applicability (/iso/soa), which is the
 * ISO-correct, authoritative surface for Annex A applicability + implementation.
 * Keeping the two apart avoids double data-entry for the same 93 controls.
 */

import { prisma } from "@/lib/prisma";
import {
  loadEngineControls,
  recomputeAssessment,
  RECONCILE_ADDED,
} from "@/lib/compliance/engine";
import {
  clauseConformance,
  clauseNumberFromCode,
  type ClauseConformance,
} from "./conformance";

const ISO_KEY = "iso_27001";
const CLAUSE_PREFIX = "ISO-CL.";

/** Clause controls in scope: ISO-CL.* mapped to the iso_27001 framework. */
async function isoClauseControls() {
  return (await loadEngineControls()).filter(
    (c) => c.code.startsWith(CLAUSE_PREFIX) && c.frameworkIds.includes(ISO_KEY),
  );
}

/** Most-recent ISO assessment for an org (null if none). */
export async function findLatestIsoAssessment(orgId: string) {
  return prisma.assessment.findFirst({
    where: { orgId, frameworkIds: { has: ISO_KEY } },
    orderBy: { createdAt: "desc" },
    select: { id: true, status: true, createdAt: true },
  });
}

/** Ensure a CompanyProfile exists for the org (the Assessment FK requires one). */
async function ensureCompanyProfile(orgId: string): Promise<string> {
  const existing = await prisma.companyProfile.findFirst({
    where: { orgId },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });
  if (existing) return existing.id;
  const created = await prisma.companyProfile.create({
    data: {
      orgId,
      name: "ISMS Organisation",
      industrySector: "Information Security (ISO/IEC 27001)",
    },
    select: { id: true },
  });
  return created.id;
}

/**
 * Create a fresh ISO 27001 conformance assessment over clauses 4–10.
 * Returns the new assessment id.
 */
export async function createIsoAssessment(orgId: string): Promise<string> {
  const controls = await isoClauseControls();
  if (controls.length === 0) {
    throw new Error("iso-catalog-not-seeded");
  }
  const companyProfileId = await ensureCompanyProfile(orgId);

  const questions = await prisma.controlQuestion.findMany({
    where: { universalControlId: { in: controls.map((c) => c.id) } },
    orderBy: [{ universalControlId: "asc" }, { order: "asc" }],
    select: { id: true, universalControlId: true },
  });

  const assessment = await prisma.assessment.create({
    data: {
      orgId,
      companyProfileId,
      frameworkIds: [ISO_KEY],
      status: "in_progress",
    },
    select: { id: true },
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

  const framework = await prisma.framework.findUnique({
    where: { key: ISO_KEY },
    select: { id: true },
  });
  if (framework) {
    await prisma.frameworkScore.create({
      data: { assessmentId: assessment.id, frameworkId: framework.id },
    });
  }

  await recomputeAssessment(assessment.id);
  return assessment.id;
}

/**
 * Re-scope an existing ISO assessment to the current clause catalog: add items
 * for newly-seeded clause questions (e.g. after a catalog refresh). Clause-only
 * — never pulls in Annex A controls. Returns true if the scope changed.
 *
 * The /iso/assessment page calls this via getOrCreateIsoAssessment, so ISO
 * assessments self-heal through THIS path and never through the generic
 * reconcileAssessmentScope (which would add Annex A items).
 */
export async function reconcileIsoAssessmentScope(
  assessmentId: string,
): Promise<boolean> {
  const inScope = await isoClauseControls();
  const inScopeIds = new Set(inScope.map((c) => c.id));

  const existingItems = await prisma.assessmentItem.findMany({
    where: { assessmentId },
    select: {
      id: true,
      universalControlId: true,
      controlQuestionId: true,
      order: true,
    },
  });
  const existingQ = new Set(existingItems.map((i) => i.controlQuestionId));

  const newQuestions = await prisma.controlQuestion.findMany({
    where: {
      universalControlId: { in: inScope.map((c) => c.id) },
      id: { notIn: existingItems.map((i) => i.controlQuestionId) },
    },
    orderBy: [{ universalControlId: "asc" }, { order: "asc" }],
    select: { id: true, universalControlId: true },
  });
  const toAdd = newQuestions.filter((q) => !existingQ.has(q.id));

  // Defensive: drop any item whose control somehow left clause scope.
  const toDelete = existingItems
    .filter((i) => !inScopeIds.has(i.universalControlId))
    .map((i) => i.id);

  if (toAdd.length === 0 && toDelete.length === 0) return false;

  if (toDelete.length > 0) {
    await prisma.assessmentItem.deleteMany({ where: { id: { in: toDelete } } });
  }
  if (toAdd.length > 0) {
    const baseOrder =
      existingItems.reduce((m, i) => Math.max(m, i.order), 0) + 1;
    await prisma.assessmentItem.createMany({
      data: toAdd.map((q, i) => ({
        assessmentId,
        universalControlId: q.universalControlId,
        controlQuestionId: q.id,
        applicable: true,
        applicabilityReason: RECONCILE_ADDED,
        status: "not_implemented" as const,
        order: baseOrder + i,
      })),
    });
  }

  await recomputeAssessment(assessmentId);
  return true;
}

/** Reuse an in-progress ISO assessment if present (re-scoped), else create one. */
export async function getOrCreateIsoAssessment(orgId: string): Promise<string> {
  const existing = await prisma.assessment.findFirst({
    where: { orgId, frameworkIds: { has: ISO_KEY }, status: "in_progress" },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });
  if (existing) {
    await reconcileIsoAssessmentScope(existing.id);
    return existing.id;
  }
  return createIsoAssessment(orgId);
}

export type IsoConformance = ClauseConformance & {
  assessmentId: string;
  total: number;
};

/**
 * Compute ISMS clause conformance (overall + per clause 4–10) for the org's
 * latest ISO assessment. Returns null if there is no ISO assessment yet.
 */
export async function getIsoConformance(
  orgId: string,
): Promise<IsoConformance | null> {
  const latest = await findLatestIsoAssessment(orgId);
  if (!latest) return null;

  const items = await prisma.assessmentItem.findMany({
    where: {
      assessmentId: latest.id,
      control: { code: { startsWith: CLAUSE_PREFIX } },
    },
    select: {
      status: true,
      applicable: true,
      control: { select: { code: true } },
    },
  });

  const rollup = clauseConformance(
    items
      .map((it) => {
        const clause = clauseNumberFromCode(it.control.code);
        return clause === null
          ? null
          : { clause, status: it.status, applicable: it.applicable };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null),
  );

  return { ...rollup, assessmentId: latest.id, total: items.length };
}
