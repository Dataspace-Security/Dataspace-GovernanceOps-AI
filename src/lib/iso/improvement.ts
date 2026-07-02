/**
 * Pure ISO/IEC 27001 clause 10.1 logic — the continual-improvement / OFI
 * (opportunities-for-improvement) log. These are proactive opportunities to
 * improve the suitability, adequacy and effectiveness of the ISMS — distinct
 * from corrective action for nonconformities (clause 10.2 / the CAPA &
 * remediation backlog). An opportunity is "open" while proposed, approved or in
 * progress; "implemented" once realised; "rejected" if not pursued. No
 * prisma/next imports → unit-testable; `now` is always injected.
 */

import type { CalendarItem, IsoObligationStatus } from "@/lib/iso/obligations";

export const ISO_IMPROVEMENT_SOURCES = [
  "audit",
  "management_review",
  "risk_review",
  "monitoring",
  "incident",
  "suggestion",
  "other",
] as const;
export type IsoImprovementSource = (typeof ISO_IMPROVEMENT_SOURCES)[number];

export const ISO_IMPROVEMENT_STATUSES = [
  "proposed",
  "approved",
  "in_progress",
  "implemented",
  "rejected",
] as const;
export type IsoImprovementStatus = (typeof ISO_IMPROVEMENT_STATUSES)[number];

export const ISO_IMPROVEMENT_PRIORITIES = ["low", "medium", "high"] as const;
export type IsoImprovementPriority =
  (typeof ISO_IMPROVEMENT_PRIORITIES)[number];

const DAY_MS = 24 * 60 * 60 * 1000;

/** Open = still being pursued (proposed/approved/in_progress); not implemented/rejected. */
const isOpenImprovement = (status: string) =>
  status !== "implemented" && status !== "rejected";

/** An open opportunity whose target date has passed is overdue. */
export function improvementOverdue(
  targetDate: Date | null,
  status: string,
  now: Date,
): boolean {
  return (
    isOpenImprovement(status) &&
    !!targetDate &&
    targetDate.getTime() < now.getTime()
  );
}

export type ImprovementLite = {
  status: string;
  priority: string;
  targetDate: Date | null;
};

export type ImprovementRollup = {
  total: number;
  /** Open opportunities (proposed/approved/in_progress). */
  open: number;
  /** Opportunities currently in progress. */
  inProgress: number;
  /** Implemented opportunities (realised improvements). */
  implemented: number;
  /** Rejected opportunities (decided not to pursue). */
  rejected: number;
  /** Open opportunities past their target date. */
  overdue: number;
  /** Open high-priority opportunities. */
  highPriorityOpen: number;
  /** % implemented of those pursued (excludes rejected). */
  implementedPct: number;
  /** At least one opportunity is logged. */
  hasRegister: boolean;
};

export function improvementRollup(
  rows: ImprovementLite[],
  now: Date = new Date(),
): ImprovementRollup {
  let open = 0;
  let inProgress = 0;
  let implemented = 0;
  let rejected = 0;
  let overdue = 0;
  let highPriorityOpen = 0;
  for (const r of rows) {
    if (r.status === "implemented") implemented++;
    else if (r.status === "rejected") rejected++;
    if (isOpenImprovement(r.status)) {
      open++;
      if (r.status === "in_progress") inProgress++;
      if (r.priority === "high") highPriorityOpen++;
      if (improvementOverdue(r.targetDate, r.status, now)) overdue++;
    }
  }
  const pursued = rows.length - rejected;
  return {
    total: rows.length,
    open,
    inProgress,
    implemented,
    rejected,
    overdue,
    highPriorityOpen,
    implementedPct:
      pursued === 0 ? 0 : Math.round((implemented / pursued) * 100),
    hasRegister: rows.length > 0,
  };
}

/**
 * Forward-looking ISMS-calendar entries: each open opportunity with a target
 * date becomes an "improvement_due" item. Overdue when past, due within
 * `soonWindowDays`, otherwise upcoming. Implemented/rejected or no-date skipped.
 */
export function improvementDueItems(
  rows: {
    id: string;
    title: string;
    ownerRole: string | null;
    status: string;
    targetDate: Date | null;
  }[],
  now: Date,
  soonWindowDays = 30,
): CalendarItem[] {
  const items: CalendarItem[] = [];
  const soonMs = soonWindowDays * DAY_MS;
  for (const r of rows) {
    if (!isOpenImprovement(r.status) || !r.targetDate) continue;
    const delta = r.targetDate.getTime() - now.getTime();
    const status: IsoObligationStatus =
      delta < 0 ? "overdue" : delta <= soonMs ? "due" : "upcoming";
    items.push({
      id: `improvement-${r.id}`,
      type: "improvement_due",
      title: `Improvement target: ${r.title}`,
      ownerRole: r.ownerRole,
      dueDate: r.targetDate,
      status,
    });
  }
  return items;
}
