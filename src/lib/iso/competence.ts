/**
 * Pure ISO/IEC 27001 clause 7.2 competence logic — the competence required of
 * persons whose work affects information-security performance, the actions to
 * acquire it, and the documented evidence retained that it has been achieved.
 * The rollup feeds the competence register page, the dashboard tile, the
 * clause-7.5 documented-information index and the audit pack. The "evidence
 * retained" rows ARE the 7.2 documented information (7.2 d). No prisma/next
 * imports → unit-testable; `now` is always injected.
 */

import type { CalendarItem, IsoObligationStatus } from "@/lib/iso/obligations";

export const ISO_COMPETENCE_STATUSES = [
  "planned", // competence requirement identified, action not started
  "in_progress", // training/acquisition under way
  "met", // competence demonstrated and evidenced
  "gap", // person is not yet competent (open gap)
] as const;
export type IsoCompetenceStatus = (typeof ISO_COMPETENCE_STATUSES)[number];

export const ISO_COMPETENCE_EVIDENCE_TYPES = [
  "education",
  "training",
  "experience",
  "certification",
  "other",
] as const;
export type IsoCompetenceEvidenceType =
  (typeof ISO_COMPETENCE_EVIDENCE_TYPES)[number];

/** A competence requirement is "met" once it has been demonstrated. */
export const isCompetenceMet = (status: string) => status === "met";

/**
 * Whether a competence record carries retained documented evidence (clause
 * 7.2 d) — a non-empty evidence reference.
 */
export function hasCompetenceEvidence(row: {
  evidenceRef: string | null;
}): boolean {
  return !!(row.evidenceRef ?? "").trim();
}

export type CompetenceLite = {
  status: string;
  evidenceRef: string | null;
  nextReviewDate: Date | null;
};

export type CompetenceRollup = {
  total: number;
  /** Requirements demonstrated as met. */
  met: number;
  /** Open competence gaps (status = gap). */
  gaps: number;
  /** Requirements still being acquired (planned | in_progress). */
  inProgress: number;
  /** Records carrying retained evidence of competence (clause 7.2 d). */
  withEvidence: number;
  /** At least one competence requirement is on the register. */
  defined: boolean;
  /** At least one record holds retained evidence (drives the 7.5 doc item). */
  hasEvidence: boolean;
  /** % of requirements met (0 when none recorded). */
  metPct: number;
  /** Records whose next-review date has passed. */
  overdueReviews: number;
};

export function competenceRollup(
  rows: CompetenceLite[],
  now: Date = new Date(),
): CompetenceRollup {
  let met = 0;
  let gaps = 0;
  let inProgress = 0;
  let withEvidence = 0;
  let overdueReviews = 0;
  for (const r of rows) {
    if (isCompetenceMet(r.status)) met++;
    else if (r.status === "gap") gaps++;
    else if (r.status === "planned" || r.status === "in_progress") inProgress++;
    if (hasCompetenceEvidence(r)) withEvidence++;
    if (r.nextReviewDate && r.nextReviewDate.getTime() < now.getTime())
      overdueReviews++;
  }
  const total = rows.length;
  return {
    total,
    met,
    gaps,
    inProgress,
    withEvidence,
    defined: total > 0,
    hasEvidence: withEvidence > 0,
    metPct: total === 0 ? 0 : Math.round((met / total) * 100),
    overdueReviews,
  };
}

/**
 * Forward-looking ISMS-calendar entries from competence records that carry a
 * next-review date: overdue when past due, due within `soonWindowDays`, else
 * upcoming. Records with no review date are skipped (nothing scheduled).
 */
export function competenceReviewItems(
  rows: {
    id: string;
    roleTitle: string;
    personName: string | null;
    nextReviewDate: Date | null;
  }[],
  now: Date,
  soonWindowDays = 30,
): CalendarItem[] {
  const items: CalendarItem[] = [];
  const soonMs = soonWindowDays * 24 * 60 * 60 * 1000;
  for (const r of rows) {
    if (!r.nextReviewDate) continue;
    const delta = r.nextReviewDate.getTime() - now.getTime();
    const status: IsoObligationStatus =
      delta < 0 ? "overdue" : delta <= soonMs ? "due" : "upcoming";
    items.push({
      id: `comp-${r.id}`,
      type: "competence_review",
      title: `Competence review: ${r.roleTitle}${
        r.personName ? ` (${r.personName})` : ""
      }`,
      ownerRole: r.roleTitle,
      dueDate: r.nextReviewDate,
      status,
    });
  }
  return items;
}
