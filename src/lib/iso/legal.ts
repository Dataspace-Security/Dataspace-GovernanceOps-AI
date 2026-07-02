/**
 * Pure ISO/IEC 27001 Annex A 5.31 logic — the legal, statutory, regulatory and
 * contractual requirements relevant to information security, the organisation's
 * approach to meet them, and which Annex A controls satisfy each. A requirement
 * is "addressed" once its approach is in place; "gap" flags one not yet met.
 * Requirements are reviewed periodically so the register stays current. No
 * prisma/next imports → unit-testable; `now` is always injected.
 */

import type { CalendarItem, IsoObligationStatus } from "@/lib/iso/obligations";

export const ISO_LEGAL_TYPES = [
  "statutory",
  "regulatory",
  "contractual",
  "other",
] as const;
export type IsoLegalType = (typeof ISO_LEGAL_TYPES)[number];

export const ISO_LEGAL_STATUSES = [
  "identified",
  "assessed",
  "addressed",
  "gap",
] as const;
export type IsoLegalStatus = (typeof ISO_LEGAL_STATUSES)[number];

const DAY_MS = 24 * 60 * 60 * 1000;

/** A requirement whose review date has passed is overdue for re-verification. */
export function legalReviewOverdue(
  nextReviewDate: Date | null,
  now: Date,
): boolean {
  return !!nextReviewDate && nextReviewDate.getTime() < now.getTime();
}

export type LegalLite = {
  requirementType: string;
  status: string;
  howAddressed: string | null;
  nextReviewDate: Date | null;
};

export type LegalRollup = {
  total: number;
  /** Requirements whose approach to meet is in place (status === addressed). */
  addressed: number;
  /** Requirements explicitly flagged as not yet met (status === gap). */
  gaps: number;
  /** Requirements that document their approach to meet (5.31). */
  withApproach: number;
  /** Counts by requirement type. */
  statutory: number;
  regulatory: number;
  contractual: number;
  /** Requirements whose periodic review date has passed. */
  overdueReviews: number;
  /** % of requirements addressed. */
  addressedPct: number;
  /** At least one requirement is on the register. */
  hasRegister: boolean;
};

export function legalRollup(
  rows: LegalLite[],
  now: Date = new Date(),
): LegalRollup {
  let addressed = 0;
  let gaps = 0;
  let withApproach = 0;
  let statutory = 0;
  let regulatory = 0;
  let contractual = 0;
  let overdueReviews = 0;
  for (const r of rows) {
    if (r.status === "addressed") addressed++;
    if (r.status === "gap") gaps++;
    if ((r.howAddressed ?? "").trim()) withApproach++;
    if (r.requirementType === "statutory") statutory++;
    else if (r.requirementType === "regulatory") regulatory++;
    else if (r.requirementType === "contractual") contractual++;
    if (legalReviewOverdue(r.nextReviewDate, now)) overdueReviews++;
  }
  return {
    total: rows.length,
    addressed,
    gaps,
    withApproach,
    statutory,
    regulatory,
    contractual,
    overdueReviews,
    addressedPct:
      rows.length === 0 ? 0 : Math.round((addressed / rows.length) * 100),
    hasRegister: rows.length > 0,
  };
}

/**
 * Forward-looking ISMS-calendar entries: each requirement with a next-review
 * date becomes a "legal_review" item. Overdue when past, due within
 * `soonWindowDays`, otherwise upcoming. Requirements with no review date are
 * skipped (nothing scheduled).
 */
export function legalReviewItems(
  rows: {
    id: string;
    title: string;
    ownerRole: string | null;
    nextReviewDate: Date | null;
  }[],
  now: Date,
  soonWindowDays = 30,
): CalendarItem[] {
  const items: CalendarItem[] = [];
  const soonMs = soonWindowDays * DAY_MS;
  for (const r of rows) {
    if (!r.nextReviewDate) continue;
    const delta = r.nextReviewDate.getTime() - now.getTime();
    const status: IsoObligationStatus =
      delta < 0 ? "overdue" : delta <= soonMs ? "due" : "upcoming";
    items.push({
      id: `legal-${r.id}`,
      type: "legal_review",
      title: `Legal review: ${r.title}`,
      ownerRole: r.ownerRole,
      dueDate: r.nextReviewDate,
      status,
    });
  }
  return items;
}
