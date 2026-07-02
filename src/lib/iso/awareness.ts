/**
 * Pure ISO/IEC 27001 clause 7.3 awareness logic — the activities that make
 * persons under the org's control aware of the information security policy
 * (7.3 a), their contribution to ISMS effectiveness (7.3 b) and the implications
 * of non-conformance (7.3 c). Each activity tracks audience reach, a delivery
 * cadence (overdue once a cadence has elapsed since the last delivery) and which
 * of the three required topics it covers. The rollup feeds the awareness page,
 * the dashboard tile and the audit pack. No prisma/next imports → unit-testable.
 */

import type { CalendarItem, IsoObligationStatus } from "@/lib/iso/obligations";

export const ISO_AWARENESS_CADENCES = [
  "continuous",
  "monthly",
  "quarterly",
  "annual",
  "onboarding",
  "adhoc",
] as const;
export type IsoAwarenessCadence = (typeof ISO_AWARENESS_CADENCES)[number];

export const ISO_AWARENESS_STATUSES = ["active", "retired"] as const;
export type IsoAwarenessStatus = (typeof ISO_AWARENESS_STATUSES)[number];

const isActiveAwareness = (status: string) => status === "active";

/**
 * Days in one awareness cadence. "continuous", "onboarding" and "adhoc" have no
 * fixed recurring clock → null (never overdue on a schedule, nothing to plan).
 */
export function awarenessCadenceDays(cadence: string): number | null {
  switch (cadence) {
    case "monthly":
      return 30;
    case "quarterly":
      return 91;
    case "annual":
      return 365;
    default:
      return null;
  }
}

export type AwarenessFreshness = "current" | "overdue" | "never";

/** Whether the latest delivery is still within its cadence. */
export function awarenessFreshness(
  lastDeliveredAt: Date | null,
  cadence: string,
  now: Date,
): AwarenessFreshness {
  if (!lastDeliveredAt) return "never";
  const days = awarenessCadenceDays(cadence);
  if (days == null) return "current";
  const nextDue = lastDeliveredAt.getTime() + days * 24 * 60 * 60 * 1000;
  return now.getTime() > nextDue ? "overdue" : "current";
}

/**
 * % of the audience that has completed the activity. Null when the audience size
 * is not recorded (can't compute reach); otherwise clamped to 0..100.
 */
export function completionPct(
  completedCount: number | null,
  audienceSize: number | null,
): number | null {
  if (audienceSize == null || audienceSize <= 0) return null;
  const done = completedCount ?? 0;
  return Math.max(0, Math.min(100, Math.round((done / audienceSize) * 100)));
}

export type AwarenessLite = {
  status: string;
  cadence: string;
  coversPolicy: boolean;
  coversContribution: boolean;
  coversImplications: boolean;
  audienceSize: number | null;
  completedCount: number | null;
  lastDeliveredAt: Date | null;
};

export type AwarenessRollup = {
  total: number;
  /** Active awareness activities (the programme currently running). */
  active: number;
  /** Active activities delivered at least once. */
  delivered: number;
  /** Active activities whose latest delivery is older than one cadence. */
  overdue: number;
  /** Active activities never delivered yet. */
  never: number;
  /** Mean completion % across active activities with a recorded audience size. */
  avgCompletionPct: number;
  /** At least one active activity covers clause 7.3 a) the policy. */
  coversPolicy: boolean;
  /** At least one active activity covers 7.3 b) contribution to the ISMS. */
  coversContribution: boolean;
  /** At least one active activity covers 7.3 c) implications of non-conformance. */
  coversImplications: boolean;
  /** Active activities collectively cover all three required 7.3 topics. */
  coversAllTopics: boolean;
  /** At least one active activity exists (a programme is in place). */
  hasProgramme: boolean;
};

export function awarenessRollup(
  rows: AwarenessLite[],
  now: Date = new Date(),
): AwarenessRollup {
  let active = 0;
  let delivered = 0;
  let overdue = 0;
  let never = 0;
  let coversPolicy = false;
  let coversContribution = false;
  let coversImplications = false;
  let pctSum = 0;
  let pctCount = 0;
  for (const a of rows) {
    if (!isActiveAwareness(a.status)) continue;
    active++;
    if (a.coversPolicy) coversPolicy = true;
    if (a.coversContribution) coversContribution = true;
    if (a.coversImplications) coversImplications = true;
    const f = awarenessFreshness(a.lastDeliveredAt, a.cadence, now);
    if (f === "never") never++;
    else {
      delivered++;
      if (f === "overdue") overdue++;
    }
    const pct = completionPct(a.completedCount, a.audienceSize);
    if (pct != null) {
      pctSum += pct;
      pctCount++;
    }
  }
  return {
    total: rows.length,
    active,
    delivered,
    overdue,
    never,
    avgCompletionPct: pctCount === 0 ? 0 : Math.round(pctSum / pctCount),
    coversPolicy,
    coversContribution,
    coversImplications,
    coversAllTopics: coversPolicy && coversContribution && coversImplications,
    hasProgramme: active > 0,
  };
}

/**
 * Forward-looking ISMS-calendar entries: for each active periodic awareness
 * activity delivered at least once, the next-due date (last + cadence). Overdue
 * when past, due within `soonWindowDays`, else upcoming. Continuous/onboarding/
 * adhoc cadences and never-delivered ones have no scheduled date and are skipped.
 */
export function awarenessReviewItems(
  rows: {
    id: string;
    topic: string;
    ownerRole: string | null;
    status: string;
    cadence: string;
    lastDeliveredAt: Date | null;
  }[],
  now: Date,
  soonWindowDays = 14,
): CalendarItem[] {
  const items: CalendarItem[] = [];
  const soonMs = soonWindowDays * 24 * 60 * 60 * 1000;
  for (const a of rows) {
    if (!isActiveAwareness(a.status) || !a.lastDeliveredAt) continue;
    const days = awarenessCadenceDays(a.cadence);
    if (days == null) continue;
    const nextDue = new Date(
      a.lastDeliveredAt.getTime() + days * 24 * 60 * 60 * 1000,
    );
    const delta = nextDue.getTime() - now.getTime();
    const status: IsoObligationStatus =
      delta < 0 ? "overdue" : delta <= soonMs ? "due" : "upcoming";
    items.push({
      id: `aware-${a.id}`,
      type: "awareness_due",
      title: `Awareness due: ${a.topic}`,
      ownerRole: a.ownerRole,
      dueDate: nextDue,
      status,
    });
  }
  return items;
}
