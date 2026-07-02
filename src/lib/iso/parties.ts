/**
 * Pure ISO/IEC 27001 clause 4.2 logic — the interested parties relevant to the
 * ISMS, their information-security requirements/expectations, and how those are
 * addressed (which in turn feed the ISMS scope and context of the organisation).
 * A party is "addressed" once how its requirements are met is documented.
 * Parties are reviewed periodically so the register stays current. No
 * prisma/next imports → unit-testable; `now` is always injected.
 */

import type { CalendarItem, IsoObligationStatus } from "@/lib/iso/obligations";

export const ISO_PARTY_CATEGORIES = [
  "internal",
  "external",
  "regulator",
  "customer",
  "supplier",
  "partner",
  "other",
] as const;
export type IsoPartyCategory = (typeof ISO_PARTY_CATEGORIES)[number];

export const ISO_PARTY_INFLUENCES = ["high", "medium", "low"] as const;
export type IsoPartyInfluence = (typeof ISO_PARTY_INFLUENCES)[number];

export const ISO_PARTY_STATUSES = ["active", "retired"] as const;
export type IsoPartyStatus = (typeof ISO_PARTY_STATUSES)[number];

const DAY_MS = 24 * 60 * 60 * 1000;

const isActiveParty = (status: string) => status === "active";

/** A party whose review date has passed is overdue for re-verification. */
export function partyReviewOverdue(
  nextReviewDate: Date | null,
  now: Date,
): boolean {
  return !!nextReviewDate && nextReviewDate.getTime() < now.getTime();
}

export type PartyLite = {
  status: string;
  influence: string;
  howAddressed: string | null;
  nextReviewDate: Date | null;
};

export type PartiesRollup = {
  total: number;
  /** Active parties (the register currently in operation). */
  active: number;
  /** Active parties whose requirements' approach is documented. */
  addressed: number;
  /** Active parties with no documented approach yet (a gap to close). */
  unaddressed: number;
  /** Active high-influence parties (the ones that most shape scope). */
  highInfluence: number;
  /** Active parties whose periodic review date has passed. */
  overdueReviews: number;
  /** % of active parties whose requirements are addressed. */
  addressedPct: number;
  /** At least one active party is on the register (context captured). */
  hasRegister: boolean;
};

export function partiesRollup(
  rows: PartyLite[],
  now: Date = new Date(),
): PartiesRollup {
  let active = 0;
  let addressed = 0;
  let highInfluence = 0;
  let overdueReviews = 0;
  for (const p of rows) {
    if (!isActiveParty(p.status)) continue;
    active++;
    if ((p.howAddressed ?? "").trim()) addressed++;
    if (p.influence === "high") highInfluence++;
    if (partyReviewOverdue(p.nextReviewDate, now)) overdueReviews++;
  }
  return {
    total: rows.length,
    active,
    addressed,
    unaddressed: active - addressed,
    highInfluence,
    overdueReviews,
    addressedPct: active === 0 ? 0 : Math.round((addressed / active) * 100),
    hasRegister: active > 0,
  };
}

/**
 * Forward-looking ISMS-calendar entries: each active party with a next-review
 * date becomes a "party_review" item. Overdue when past, due within
 * `soonWindowDays`, otherwise upcoming. Retired or no-date parties are skipped.
 */
export function partyReviewItems(
  rows: {
    id: string;
    name: string;
    ownerRole: string | null;
    status: string;
    nextReviewDate: Date | null;
  }[],
  now: Date,
  soonWindowDays = 30,
): CalendarItem[] {
  const items: CalendarItem[] = [];
  const soonMs = soonWindowDays * DAY_MS;
  for (const p of rows) {
    if (!isActiveParty(p.status) || !p.nextReviewDate) continue;
    const delta = p.nextReviewDate.getTime() - now.getTime();
    const status: IsoObligationStatus =
      delta < 0 ? "overdue" : delta <= soonMs ? "due" : "upcoming";
    items.push({
      id: `party-${p.id}`,
      type: "party_review",
      title: `Interested-party review: ${p.name}`,
      ownerRole: p.ownerRole,
      dueDate: p.nextReviewDate,
      status,
    });
  }
  return items;
}
