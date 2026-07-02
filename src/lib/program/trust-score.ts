import { prisma } from "@/lib/prisma";
import { getControlHealth } from "./queries";
import { getGroupEstate } from "@/lib/group/estate";

/**
 * Sprint 23 — Trust Score is the headline KPI (replaces the bare "Readiness %").
 * Pure scoring functions are exported separately so they unit-test without a DB.
 */

export type TrustInputs = {
  /** 0..100 — assessment readiness. */
  readiness: number;
  /** 0..100 — % of applicable controls with evidence. */
  evidenceCoverage: number;
  /** 0..100 — % of controls in a healthy monitoring state. */
  monitoringHealth: number;
};

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

/** Weighted blend → a single 0..100 Trust Score. */
export function trustScore({
  readiness,
  evidenceCoverage,
  monitoringHealth,
}: TrustInputs): number {
  return clamp(
    0.6 * readiness + 0.25 * evidenceCoverage + 0.15 * monitoringHealth,
  );
}

/**
 * Heuristic readiness forecast: project the share of open work closeable within
 * the horizon onto the remaining gap. Pure + deterministic for testing.
 */
export function forecastReadiness(
  current: number,
  tasksDueSoon: number,
  tasksOpen: number,
  horizonDays = 60,
): { current: number; forecast: number; horizonDays: number } {
  const completionRate =
    tasksOpen > 0 ? Math.min(1, tasksDueSoon / tasksOpen) : 0;
  const forecast = clamp(current + (100 - current) * completionRate);
  return { current: clamp(current), forecast, horizonDays };
}

// ── DB-backed wrappers ───────────────────────────────────────────────
export type TrustScoreResult = {
  score: number;
  readiness: number;
  evidenceCoverage: number;
  monitoringHealth: number;
};

export async function getTrustScoreForOrg(
  orgId: string,
): Promise<TrustScoreResult> {
  const latest = await prisma.assessment.findFirst({
    where: { orgId, frameworkIds: { has: "dpdp" } },
    orderBy: { createdAt: "desc" },
    select: { id: true, readinessScore: true },
  });
  if (!latest) {
    return { score: 0, readiness: 0, evidenceCoverage: 0, monitoringHealth: 0 };
  }

  const [items, health] = await Promise.all([
    prisma.assessmentItem.findMany({
      where: { assessmentId: latest.id, applicable: true },
      select: {
        universalControlId: true,
        _count: { select: { evidence: true } },
      },
    }),
    getControlHealth(orgId),
  ]);

  // Evidence coverage: share of controls with at least one evidence record.
  const withEvidence = new Set<string>();
  const allControls = new Set<string>();
  for (const i of items) {
    allControls.add(i.universalControlId);
    if (i._count.evidence > 0) withEvidence.add(i.universalControlId);
  }
  const evidenceCoverage = allControls.size
    ? (withEvidence.size / allControls.size) * 100
    : 0;

  // Franchise oversight (Option B) counts as one more "control" in monitoring
  // health when this org runs a group — so neglected franchises drag HQ's own
  // Trust Score, and a clean estate lifts it. No-op for non-group orgs.
  const estate = await getGroupEstate(orgId);
  const oversightUnit =
    estate && estate.entities > 0
      ? { total: 1, healthy: estate.status === "ok" ? 1 : 0 }
      : { total: 0, healthy: 0 };

  const healthyCount =
    health.filter((c) => c.status === "healthy").length + oversightUnit.healthy;
  const healthTotal = health.length + oversightUnit.total;
  const monitoringHealth = healthTotal ? (healthyCount / healthTotal) * 100 : 0;

  const readiness = latest.readinessScore;
  return {
    readiness,
    evidenceCoverage: clamp(evidenceCoverage),
    monitoringHealth: clamp(monitoringHealth),
    score: trustScore({ readiness, evidenceCoverage, monitoringHealth }),
  };
}

export type BenchmarkComparison = {
  score: number;
  industryAvg: number;
  top10: number;
  industry: string;
} | null;

const K_ANON = 5;

/** Org's Trust Score against its industry benchmark (k-anonymity ≥ 5). */
export async function getBenchmarkComparison(
  orgId: string,
): Promise<BenchmarkComparison> {
  const latest = await prisma.assessment.findFirst({
    where: { orgId, frameworkIds: { has: "dpdp" } },
    orderBy: { createdAt: "desc" },
    select: { companyProfile: { select: { industrySector: true } } },
  });
  const industry = latest?.companyProfile.industrySector ?? "default";

  const snapshot =
    (await prisma.benchmarkSnapshot.findFirst({
      where: { industry, sampleSize: { gte: K_ANON } },
      orderBy: { periodKey: "desc" },
    })) ??
    (await prisma.benchmarkSnapshot.findFirst({
      where: { industry: "default", sampleSize: { gte: K_ANON } },
      orderBy: { periodKey: "desc" },
    }));

  if (!snapshot) return null;

  const { score } = await getTrustScoreForOrg(orgId);
  return {
    score,
    industryAvg: snapshot.avgReadiness,
    top10: snapshot.p90,
    industry:
      snapshot.industry === "default" ? "All industries" : snapshot.industry,
  };
}

export type ReadinessForecast = {
  current: number;
  forecast: number;
  horizonDays: number;
};

const HORIZON_DAYS = 60;

/** Project readiness from open-task velocity over the next horizon window. */
export async function getReadinessForecast(
  orgId: string,
): Promise<ReadinessForecast> {
  const latest = await prisma.assessment.findFirst({
    where: { orgId, frameworkIds: { has: "dpdp" } },
    orderBy: { createdAt: "desc" },
    select: { readinessScore: true },
  });
  const current = latest?.readinessScore ?? 0;

  const horizon = new Date();
  horizon.setDate(horizon.getDate() + HORIZON_DAYS);

  const [tasksOpen, tasksDueSoon] = await Promise.all([
    prisma.remediationTask.count({
      where: { orgId, status: { not: "closed" } },
    }),
    prisma.remediationTask.count({
      where: {
        orgId,
        status: { not: "closed" },
        dueDate: { lte: horizon },
      },
    }),
  ]);

  return forecastReadiness(current, tasksDueSoon, tasksOpen, HORIZON_DAYS);
}
