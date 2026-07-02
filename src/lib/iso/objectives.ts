/**
 * Pure ISO/IEC 27001 clause 6.2 information security objectives logic — the
 * measurable objectives an org sets at relevant functions/levels, each with a
 * plan (what/who/when) and a way to evaluate results. Numeric baseline/target/
 * current drive a % progress toward target; the rollup feeds the dashboard, the
 * Stage 1 gate and the audit pack. No prisma/next imports → unit-testable.
 */

import type { CalendarItem, IsoObligationStatus } from "@/lib/iso/obligations";

export const ISO_OBJECTIVE_STATUSES = [
  "planned",
  "in_progress",
  "achieved",
  "missed",
  "cancelled",
] as const;
export type IsoObjectiveStatus = (typeof ISO_OBJECTIVE_STATUSES)[number];

/** An objective is "active" while it's still being pursued. */
export const isActiveObjective = (status: string) =>
  status === "planned" || status === "in_progress";

/**
 * A clause 6.2(b) "measurable" objective is one carrying both a metric (how it
 * is measured) and a numeric target to measure against.
 */
export function isMeasurableObjective(o: {
  metric: string | null;
  target: number | null;
}): boolean {
  return !!(o.metric ?? "").trim() && o.target != null;
}

/**
 * % progress from baseline toward target given the latest current value.
 * Handles both increase goals (target > baseline) and reduction goals
 * (target < baseline). Returns null when not numerically computable; otherwise
 * clamps to 0..100. When baseline === target the objective is met iff current
 * has reached it.
 */
export function objectiveProgressPct(
  baseline: number | null,
  target: number | null,
  current: number | null,
): number | null {
  if (target == null || current == null) return null;
  const base = baseline ?? 0;
  if (target === base) return current === target ? 100 : 0;
  const pct = ((current - base) / (target - base)) * 100;
  if (!Number.isFinite(pct)) return null;
  return Math.max(0, Math.min(100, Math.round(pct)));
}

export type ObjectiveLite = {
  status: string;
  metric: string | null;
  target: number | null;
  baseline: number | null;
  current: number | null;
  dueDate: Date | null;
};

export type ObjectivesRollup = {
  total: number;
  /** Active (planned|in_progress) objectives still being pursued. */
  active: number;
  achieved: number;
  missed: number;
  /** Active objectives that are measurable (metric + numeric target). */
  measurable: number;
  /** Active objectives past their due date (not yet achieved). */
  overdue: number;
  /** Mean progress % across active measurable objectives (0 when none). */
  avgProgressPct: number;
  /** % of active objectives that are measurable (100 when no active). */
  measurablePct: number;
  /** At least one measurable objective exists (clause 6.2 Stage 1 gate). */
  hasMeasurable: boolean;
};

export function objectivesRollup(
  objectives: ObjectiveLite[],
  now: Date = new Date(),
): ObjectivesRollup {
  let active = 0;
  let achieved = 0;
  let missed = 0;
  let measurable = 0;
  let overdue = 0;
  let progressSum = 0;
  let progressCount = 0;
  let hasMeasurable = false;
  for (const o of objectives) {
    // A cancelled objective is withdrawn — it must not satisfy the clause 6.2
    // "objectives established" gate even if it was measurable.
    if (isMeasurableObjective(o) && o.status !== "cancelled")
      hasMeasurable = true;
    if (o.status === "achieved") achieved++;
    if (o.status === "missed") missed++;
    if (!isActiveObjective(o.status)) continue;
    active++;
    if (isMeasurableObjective(o)) {
      measurable++;
      const p = objectiveProgressPct(o.baseline, o.target, o.current);
      if (p != null) {
        progressSum += p;
        progressCount++;
      }
    }
    if (o.dueDate && o.dueDate.getTime() < now.getTime()) overdue++;
  }
  return {
    total: objectives.length,
    active,
    achieved,
    missed,
    measurable,
    overdue,
    avgProgressPct:
      progressCount === 0 ? 0 : Math.round(progressSum / progressCount),
    measurablePct: active === 0 ? 100 : Math.round((measurable / active) * 100),
    hasMeasurable,
  };
}

/**
 * Derive forward-looking ISMS-calendar entries from active objectives that have
 * a target date: overdue when past due, due when within `soonWindowDays`,
 * otherwise upcoming. Achieved/missed/cancelled objectives and ones with no
 * due date are skipped (nothing scheduled).
 */
export function objectiveReviewItems(
  objectives: {
    id: string;
    title: string;
    ownerRole: string | null;
    status: string;
    dueDate: Date | null;
  }[],
  now: Date,
  soonWindowDays = 30,
): CalendarItem[] {
  const items: CalendarItem[] = [];
  const soonMs = soonWindowDays * 24 * 60 * 60 * 1000;
  for (const o of objectives) {
    if (!o.dueDate || !isActiveObjective(o.status)) continue;
    const delta = o.dueDate.getTime() - now.getTime();
    const status: IsoObligationStatus =
      delta < 0 ? "overdue" : delta <= soonMs ? "due" : "upcoming";
    items.push({
      id: `obj-${o.id}`,
      type: "objective_target",
      title: `Objective target: ${o.title}`,
      ownerRole: o.ownerRole,
      dueDate: o.dueDate,
      status,
    });
  }
  return items;
}
