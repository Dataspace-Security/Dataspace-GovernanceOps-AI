/**
 * Pure ISO/IEC 27001 business-continuity & ICT-readiness register logic —
 * Annex A 5.29 (information security during disruption) and 5.30 (ICT readiness
 * for business continuity). Each plan is a continuity arrangement for a business
 * process / ICT service / site / supplier dependency, carrying recovery
 * objectives (RTO/RPO) and a TEST loop: 5.30 requires ICT readiness to be
 * planned, implemented AND tested.
 *
 * The rollup feeds the continuity page, the dashboard and the audit pack; the
 * test-due logic drives the ISMS calendar reminders. No prisma/next imports →
 * unit-testable.
 */

import type { CalendarItem } from "./obligations";

export const CONTINUITY_PLAN_TYPES = [
  "business_process",
  "ict_service",
  "site",
  "supplier",
] as const;
export type ContinuityPlanType = (typeof CONTINUITY_PLAN_TYPES)[number];

export const CONTINUITY_CRITICALITIES = [
  "critical",
  "high",
  "medium",
  "low",
] as const;
export type ContinuityCriticality = (typeof CONTINUITY_CRITICALITIES)[number];

export const CONTINUITY_CADENCES = [
  "none",
  "quarterly",
  "semiannual",
  "annual",
] as const;
export type ContinuityCadence = (typeof CONTINUITY_CADENCES)[number];

export const CONTINUITY_STATUSES = ["draft", "active", "retired"] as const;
export type ContinuityStatus = (typeof CONTINUITY_STATUSES)[number];

/** Criticality ordering — higher = more critical. */
export const criticalityRank: Record<ContinuityCriticality, number> = {
  critical: 3,
  high: 2,
  medium: 1,
  low: 0,
};

const CADENCE_MONTHS: Record<ContinuityCadence, number | null> = {
  none: null,
  quarterly: 3,
  semiannual: 6,
  annual: 12,
};

/** A plan that is live and in-scope for the ISMS (not a draft or retired). */
export const isActivePlan = (status: string) => status === "active";

/** The 5.29/5.30 risk focus — critical or high criticality. */
export const isCriticalPlan = (criticality: string) =>
  criticality === "critical" || criticality === "high";

export const planTypeLabel = (t: string): string =>
  ({
    business_process: "Business process",
    ict_service: "ICT service",
    site: "Site / facility",
    supplier: "Supplier dependency",
  })[t] ?? t;

function addMonths(d: Date, months: number): Date {
  const r = new Date(d.getTime());
  r.setMonth(r.getMonth() + months);
  return r;
}

/**
 * When the next 5.30 continuity test is due, or null when no cadence is set.
 * An active plan on a cadence that has never been tested is due immediately.
 */
export function nextContinuityTestDue(
  lastTestedAt: Date | null,
  cadence: string,
  now: Date,
): Date | null {
  const months = CADENCE_MONTHS[cadence as ContinuityCadence];
  if (months == null) return null;
  if (!lastTestedAt) return now;
  return addMonths(lastTestedAt, months);
}

export type ContinuityLite = {
  criticality: string;
  rtoHours: number | null;
  lastTestedAt: Date | null;
  testCadence: string;
  status: string;
};

/** Is an active plan's 5.30 test overdue as of `now`? */
export function isContinuityTestOverdue(p: ContinuityLite, now: Date): boolean {
  if (!isActivePlan(p.status)) return false;
  const due = nextContinuityTestDue(p.lastTestedAt, p.testCadence, now);
  return due !== null && due.getTime() <= now.getTime();
}

export type ContinuityRollup = {
  total: number;
  active: number;
  /** Active critical/high plans (the 5.29 risk focus). */
  critical: number;
  /** Active plans that have been tested at least once (5.30). */
  tested: number;
  /** Active plans never tested — the 5.30 gap. */
  untested: number;
  /** % of active plans tested (100 when there are none). */
  testedPct: number;
  /** Active plans whose 5.30 test is overdue. */
  overdueTests: number;
  /** Active plans with a recovery time objective recorded. */
  withRto: number;
  byType: { type: ContinuityPlanType; count: number }[];
  /** At least one active plan recorded. */
  hasRegister: boolean;
};

export type ContinuityRollupInput = ContinuityLite & { planType: string };

export function continuityRollup(
  plans: ContinuityRollupInput[],
  now: Date,
): ContinuityRollup {
  let active = 0;
  let critical = 0;
  let tested = 0;
  let overdueTests = 0;
  let withRto = 0;
  const typeCount = new Map<string, number>();
  for (const p of plans) {
    if (!isActivePlan(p.status)) continue;
    active++;
    if (isCriticalPlan(p.criticality)) critical++;
    if (p.lastTestedAt) tested++;
    if (isContinuityTestOverdue(p, now)) overdueTests++;
    if (p.rtoHours != null) withRto++;
    typeCount.set(p.planType, (typeCount.get(p.planType) ?? 0) + 1);
  }
  return {
    total: plans.length,
    active,
    critical,
    tested,
    untested: active - tested,
    testedPct: active === 0 ? 100 : Math.round((tested / active) * 100),
    overdueTests,
    withRto,
    byType: CONTINUITY_PLAN_TYPES.map((t) => ({
      type: t,
      count: typeCount.get(t) ?? 0,
    })).filter((x) => x.count > 0),
    hasRegister: active > 0,
  };
}

/**
 * ISMS-calendar reminders for the next 5.30 continuity test. One item per active
 * plan on a test cadence; status is overdue / due-soon / upcoming relative to
 * `now`. Mirrors the other register review-item helpers.
 */
export function continuityTestItems(
  plans: {
    id: string;
    name: string;
    ownerRole: string | null;
    status: string;
    testCadence: string;
    lastTestedAt: Date | null;
  }[],
  now: Date,
  soonWindowDays = 14,
): CalendarItem[] {
  const items: CalendarItem[] = [];
  const soonMs = soonWindowDays * 24 * 60 * 60 * 1000;
  for (const p of plans) {
    if (!isActivePlan(p.status)) continue;
    const nextDue = nextContinuityTestDue(p.lastTestedAt, p.testCadence, now);
    if (nextDue === null) continue; // no cadence → nothing to schedule
    const delta = nextDue.getTime() - now.getTime();
    items.push({
      id: `bcp-${p.id}`,
      type: "continuity_test",
      title: `Continuity test due: ${p.name}`,
      ownerRole: p.ownerRole,
      dueDate: nextDue,
      status: delta < 0 ? "overdue" : delta <= soonMs ? "due" : "upcoming",
    });
  }
  return items;
}
