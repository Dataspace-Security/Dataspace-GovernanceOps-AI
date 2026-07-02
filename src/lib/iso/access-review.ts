/**
 * Pure ISO/IEC 27001 access-review (recertification) campaign logic — Annex A
 * 5.18 (access rights: provisioning, review, modification and removal). Each
 * campaign reviews a system/scope at a cadence and is tracked to completion,
 * recording the 5.18 outcome (entries recertified, access rights revoked).
 * `dueDate` drives the overdue state and the ISMS-calendar reminders.
 *
 * No prisma/next imports → unit-testable.
 */

import type { CalendarItem } from "./obligations";

export const ACCESS_REVIEW_CADENCES = [
  "none",
  "monthly",
  "quarterly",
  "semiannual",
  "annual",
] as const;
export type AccessReviewCadence = (typeof ACCESS_REVIEW_CADENCES)[number];

export const ACCESS_REVIEW_STATUSES = [
  "planned",
  "in_progress",
  "completed",
  "cancelled",
] as const;
export type AccessReviewStatus = (typeof ACCESS_REVIEW_STATUSES)[number];

/** A campaign still to be completed (counts toward the open backlog). */
export const isOpenReview = (status: string) =>
  status === "planned" || status === "in_progress";

/** Excluded from completion coverage (neither completed nor pursued). */
const isCancelled = (status: string) => status === "cancelled";

/** Is an open campaign past its due date? */
export function accessReviewOverdue(
  dueDate: Date | null,
  status: string,
  now: Date,
): boolean {
  return isOpenReview(status) && !!dueDate && dueDate.getTime() < now.getTime();
}

export type AccessReviewLite = {
  status: string;
  dueDate: Date | null;
  entriesReviewed: number | null;
  accessRevoked: number | null;
};

export type AccessReviewRollup = {
  total: number;
  /** Completed campaigns. */
  completed: number;
  /** Open campaigns (planned or in progress). */
  open: number;
  inProgress: number;
  /** Open campaigns past their due date. */
  overdue: number;
  /** Total access entries recertified across all campaigns. */
  entriesReviewed: number;
  /** Total access rights revoked across all campaigns (the 5.18 outcome). */
  accessRevoked: number;
  /** % of non-cancelled campaigns completed (100 when there are none). */
  completedPct: number;
  hasRegister: boolean;
};

export function accessReviewRollup(
  rows: AccessReviewLite[],
  now: Date,
): AccessReviewRollup {
  let completed = 0;
  let open = 0;
  let inProgress = 0;
  let overdue = 0;
  let entriesReviewed = 0;
  let accessRevoked = 0;
  let pursued = 0; // completed + open (excludes cancelled)
  for (const r of rows) {
    entriesReviewed += r.entriesReviewed ?? 0;
    accessRevoked += r.accessRevoked ?? 0;
    if (r.status === "completed") {
      completed++;
      pursued++;
    } else if (isOpenReview(r.status)) {
      open++;
      pursued++;
      if (r.status === "in_progress") inProgress++;
      if (accessReviewOverdue(r.dueDate, r.status, now)) overdue++;
    } else if (isCancelled(r.status)) {
      // excluded from pursued
    }
  }
  return {
    total: rows.length,
    completed,
    open,
    inProgress,
    overdue,
    entriesReviewed,
    accessRevoked,
    completedPct: pursued === 0 ? 100 : Math.round((completed / pursued) * 100),
    hasRegister: rows.length > 0,
  };
}

/**
 * ISMS-calendar reminders for open, dated access-review campaigns. Overdue when
 * past due, due-soon within the window, else upcoming.
 */
export function accessReviewDueItems(
  rows: {
    id: string;
    name: string;
    reviewerRole: string | null;
    status: string;
    dueDate: Date | null;
  }[],
  now: Date,
  soonWindowDays = 14,
): CalendarItem[] {
  const items: CalendarItem[] = [];
  const soonMs = soonWindowDays * 24 * 60 * 60 * 1000;
  for (const r of rows) {
    if (!isOpenReview(r.status) || !r.dueDate) continue;
    const delta = r.dueDate.getTime() - now.getTime();
    items.push({
      id: `acc-${r.id}`,
      type: "access_review",
      title: `Access review due: ${r.name}`,
      ownerRole: r.reviewerRole,
      dueDate: r.dueDate,
      status: delta < 0 ? "overdue" : delta <= soonMs ? "due" : "upcoming",
    });
  }
  return items;
}
