/**
 * SEBI CSCRF assessment template + readiness (Sprint 40, S40-7).
 *
 * A SEBI assessment is the existing assessment engine scoped to the native
 * CSCRF standards (UniversalControl.code starting `SEBI-`, mapped to the
 * `sebi_cscrf` framework) and GRADED by the org's SebiProfile category. The
 * DPDP crosswalk proxies (also mapped to sebi_cscrf for shared evidence) are
 * deliberately excluded so this is a true standalone CSCRF assessment.
 */

import { prisma } from "@/lib/prisma";
import {
  loadEngineControls,
  recomputeAssessment,
  scoreForAssessment,
  RECONCILE_ADDED,
} from "@/lib/compliance/engine";
import {
  EXEMPT_STANDARD_CODES,
  bareStandardCode,
  isReCategory,
  type SebiReCategory,
} from "./profile";
import {
  computeCci,
  computeCciFromMeasures,
  cciBand,
  readinessIndex,
  type CciResult,
} from "./cci";
import {
  SEBI_CSCRF_FUNCTIONS,
  SEBI_CSCRF_FUNCTION_ORDER,
  type SebiFunction,
} from "../../../prisma/seed-data/sebi-cscrf-catalog";

const SEBI_KEY = "sebi_cscrf";
const CATEGORY_PREFIX = "SEBI ";

/** The org's SEBI RE category, or throw if no profile exists yet. */
export async function getSebiCategory(orgId: string): Promise<SebiReCategory> {
  const profile = await prisma.sebiProfile.findUnique({ where: { orgId } });
  if (!profile) throw new Error("sebi-profile-required");
  if (!isReCategory(profile.reCategory)) {
    throw new Error(`invalid-re-category:${profile.reCategory}`);
  }
  return profile.reCategory;
}

/**
 * The org's MEASURED CCI (the real Annexure-K filing) from the workbook, or null
 * when no parameters have been measured yet (callers fall back to the indicative
 * getSebiCci). Returns a CciResult (index + band + scored basis).
 */
export async function getSebiMeasuredCci(
  orgId: string,
): Promise<CciResult | null> {
  const rows = await prisma.sebiCciMeasurement.findMany({
    where: { orgId },
    select: { measureId: true, measuredPercent: true },
  });
  if (rows.length === 0) return null;
  const measured = new Map<string, number | null>(
    rows.map((r) => [r.measureId, r.measuredPercent]),
  );
  return computeCciFromMeasures(measured);
}

/** Most-recent SEBI assessment for an org (null if none). */
export async function findLatestSebiAssessment(orgId: string) {
  return prisma.assessment.findFirst({
    where: { orgId, frameworkIds: { has: SEBI_KEY } },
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
      name: "SEBI Regulated Entity",
      industrySector: "Financial Services (SEBI-regulated)",
      sebiRegulated: true,
    },
    select: { id: true },
  });
  return created.id;
}

/**
 * Create a fresh SEBI CSCRF assessment scoped to the org's graded category.
 * Returns the new assessment id. Requires a SebiProfile.
 */
export async function createSebiAssessment(orgId: string): Promise<string> {
  const category = await getSebiCategory(orgId);
  const exempt = EXEMPT_STANDARD_CODES[category];
  const companyProfileId = await ensureCompanyProfile(orgId);

  // Native CSCRF standards in scope: SEBI-* controls mapped to sebi_cscrf, minus
  // the standards exempted for this RE category by the official Exemption Table.
  const controls = (await loadEngineControls()).filter(
    (c) =>
      c.code.startsWith("SEBI-") &&
      c.frameworkIds.includes(SEBI_KEY) &&
      !exempt.has(bareStandardCode(c.code)),
  );
  if (controls.length === 0) {
    throw new Error("sebi-catalog-not-seeded");
  }

  const questions = await prisma.controlQuestion.findMany({
    where: { universalControlId: { in: controls.map((c) => c.id) } },
    orderBy: [{ universalControlId: "asc" }, { order: "asc" }],
    select: { id: true, universalControlId: true },
  });

  const assessment = await prisma.assessment.create({
    data: {
      orgId,
      companyProfileId,
      frameworkIds: [SEBI_KEY],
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
    where: { key: SEBI_KEY },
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
 * Re-scope an existing SEBI assessment to the org's CURRENT RE category, so
 * changing the category actually changes the checklist: add items for newly
 * in-scope standards, drop items for ones the category now relaxes (answers for
 * relaxed standards are discarded; widening re-adds them fresh). Returns true if
 * the scope changed.
 */
export async function reconcileSebiAssessmentScope(
  assessmentId: string,
  category: SebiReCategory,
): Promise<boolean> {
  const exempt = EXEMPT_STANDARD_CODES[category];
  const inScope = (await loadEngineControls()).filter(
    (c) =>
      c.code.startsWith("SEBI-") &&
      c.frameworkIds.includes(SEBI_KEY) &&
      !exempt.has(bareStandardCode(c.code)),
  );
  const inScopeIds = new Set(inScope.map((c) => c.id));

  const existingItems = await prisma.assessmentItem.findMany({
    where: { assessmentId },
    select: { id: true, universalControlId: true, order: true },
  });
  const existingCtrlIds = new Set(
    existingItems.map((i) => i.universalControlId),
  );

  const toDelete = existingItems
    .filter((i) => !inScopeIds.has(i.universalControlId))
    .map((i) => i.id);
  const toAdd = inScope.filter((c) => !existingCtrlIds.has(c.id));

  if (toDelete.length === 0 && toAdd.length === 0) return false;

  if (toDelete.length > 0) {
    await prisma.assessmentItem.deleteMany({ where: { id: { in: toDelete } } });
  }
  if (toAdd.length > 0) {
    const questions = await prisma.controlQuestion.findMany({
      where: { universalControlId: { in: toAdd.map((c) => c.id) } },
      orderBy: [{ universalControlId: "asc" }, { order: "asc" }],
      select: { id: true, universalControlId: true },
    });
    const baseOrder =
      existingItems.reduce((m, i) => Math.max(m, i.order), 0) + 1;
    await prisma.assessmentItem.createMany({
      data: questions.map((q, i) => ({
        assessmentId,
        universalControlId: q.universalControlId,
        controlQuestionId: q.id,
        applicable: true,
        // Same marker as the core reconciler so the "new controls added"
        // banner picks these up on the SEBI assessment too.
        applicabilityReason: RECONCILE_ADDED,
        status: "not_implemented" as const,
        order: baseOrder + i,
      })),
    });
  }

  await recomputeAssessment(assessmentId);
  return true;
}

/**
 * Reuse an in-progress SEBI assessment if present (re-scoped to the current RE
 * category), else create one.
 */
export async function getOrCreateSebiAssessment(
  orgId: string,
): Promise<string> {
  const existing = await prisma.assessment.findFirst({
    where: { orgId, frameworkIds: { has: SEBI_KEY }, status: "in_progress" },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });
  if (existing) {
    const category = await getSebiCategory(orgId).catch(() => null);
    if (category) {
      await reconcileSebiAssessmentScope(existing.id, category);
    }
    return existing.id;
  }
  return createSebiAssessment(orgId);
}

export type SebiFunctionReadiness = {
  fn: SebiFunction;
  label: string;
  score: number; // 0..100
  total: number;
  implemented: number;
  partial: number;
  notImplemented: number;
  na: number;
};

export type SebiReadiness = {
  assessmentId: string;
  category: SebiReCategory;
  readinessScore: number; // 0..100 overall
  total: number;
  answered: number; // applicable items that are implemented/partial/na (not "not_implemented")
  byFunction: SebiFunctionReadiness[];
};

/** Map a "SEBI <Function>" category label back to its function key. */
function functionForCategory(category: string): SebiFunction | null {
  if (!category.startsWith(CATEGORY_PREFIX)) return null;
  const label = category.slice(CATEGORY_PREFIX.length);
  const entry = (
    Object.entries(SEBI_CSCRF_FUNCTIONS) as [SebiFunction, string][]
  ).find(([, l]) => l === label);
  return entry ? entry[0] : null;
}

/**
 * Compute SEBI readiness (overall + per CSCRF function) for the org's latest
 * SEBI assessment. Returns null if there is no SEBI assessment yet.
 */
export async function getSebiReadiness(
  orgId: string,
): Promise<SebiReadiness | null> {
  const latest = await findLatestSebiAssessment(orgId);
  if (!latest) return null;
  const category = await getSebiCategory(orgId).catch(() => null);

  const score = await scoreForAssessment(latest.id);
  if (!score) return null;

  // Per-function status counts straight from the persisted items.
  const items = await prisma.assessmentItem.findMany({
    where: { assessmentId: latest.id },
    select: {
      status: true,
      applicable: true,
      control: { select: { category: true } },
    },
  });

  const acc = new Map<
    SebiFunction,
    Omit<SebiFunctionReadiness, "fn" | "label" | "score">
  >();
  for (const fn of SEBI_CSCRF_FUNCTION_ORDER) {
    acc.set(fn, {
      total: 0,
      implemented: 0,
      partial: 0,
      notImplemented: 0,
      na: 0,
    });
  }
  let answered = 0;
  for (const it of items) {
    const fn = functionForCategory(it.control.category);
    if (!fn) continue;
    const a = acc.get(fn)!;
    a.total++;
    if (it.status === "implemented") a.implemented++;
    else if (it.status === "partial") a.partial++;
    else if (it.status === "na") a.na++;
    else a.notImplemented++;
    if (it.applicable && it.status !== "not_implemented") answered++;
  }

  const byFunction: SebiFunctionReadiness[] = SEBI_CSCRF_FUNCTION_ORDER.map(
    (fn) => {
      const a = acc.get(fn)!;
      const scored = a.implemented * 100 + a.partial * 50;
      const denom = a.total - a.na;
      const fnScore = denom > 0 ? Math.round(scored / denom) : 0;
      return { fn, label: SEBI_CSCRF_FUNCTIONS[fn], score: fnScore, ...a };
    },
  ).filter((f) => f.total > 0);

  return {
    assessmentId: latest.id,
    category: (category ?? "mii") as SebiReCategory,
    readinessScore: score.readinessScore,
    total: items.length,
    answered,
    byFunction,
  };
}

export type SebiCciFunctionResult = CciResult & {
  fn: SebiFunction;
  label: string;
};

export type SebiCci = {
  assessmentId: string;
  overall: CciResult;
  byFunction: SebiCciFunctionResult[];
};

/**
 * Compute the criticality-weighted Cyber Capability Index (overall + per CSCRF
 * function) for the org's latest SEBI assessment. Returns null if none exists.
 */
export async function getSebiCci(orgId: string): Promise<SebiCci | null> {
  const latest = await findLatestSebiAssessment(orgId);
  if (!latest) return null;

  const items = await prisma.assessmentItem.findMany({
    where: { assessmentId: latest.id },
    select: {
      status: true,
      applicable: true,
      control: { select: { code: true, category: true } },
    },
  });

  // Overall CCI: official Annexure-K 23-parameter weighted index (indicative —
  // derived from the implementation status of each parameter's linked standard).
  const overall = computeCci(
    items.map((it) => ({
      code: bareStandardCode(it.control.code),
      status: it.status,
      applicable: it.applicable,
    })),
  );

  // Per-function rollup: indicative readiness (not the official CCI, which is a
  // single weighted index). Kept for the workspace's per-function view.
  const byFunction: SebiCciFunctionResult[] = SEBI_CSCRF_FUNCTION_ORDER.map(
    (fn) => {
      const label = SEBI_CSCRF_FUNCTIONS[fn];
      const subset = items.filter(
        (it) => functionForCategory(it.control.category) === fn,
      );
      const r = readinessIndex(subset);
      return {
        fn,
        label,
        index: r.index,
        band: cciBand(r.index),
        scored: r.scored,
        excluded: r.excluded,
        weightBasis: r.scored,
        // Per-function readiness is indicative only — never an Annexure-K
        // filing value.
        filingIndex: r.index,
        complete: false,
      };
    },
  ).filter((f) => f.scored + f.excluded > 0);

  return { assessmentId: latest.id, overall, byFunction };
}
