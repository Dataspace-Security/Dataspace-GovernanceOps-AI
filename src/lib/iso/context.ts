/**
 * Pure ISO/IEC 27001 clause 4.1 logic — the internal and external issues
 * relevant to the ISMS and that affect its ability to achieve its intended
 * outcomes. An issue is "addressed" once its implication for the ISMS is
 * documented. Issues are reviewed periodically so the register stays current
 * (clause 4.1 + management review 9.3). No prisma/next imports → unit-testable;
 * `now` is always injected.
 */

import type { CalendarItem, IsoObligationStatus } from "@/lib/iso/obligations";

export const ISO_CONTEXT_KINDS = ["internal", "external"] as const;
export type IsoContextKind = (typeof ISO_CONTEXT_KINDS)[number];

export const ISO_CONTEXT_CATEGORIES = [
  "technological",
  "legal_regulatory",
  "organisational",
  "market",
  "political",
  "environmental",
  "social",
  "other",
] as const;
export type IsoContextCategory = (typeof ISO_CONTEXT_CATEGORIES)[number];

export const ISO_CONTEXT_NATURES = ["threat", "opportunity", "both"] as const;
export type IsoContextNature = (typeof ISO_CONTEXT_NATURES)[number];

export const ISO_CONTEXT_STATUSES = ["active", "monitoring", "closed"] as const;
export type IsoContextStatus = (typeof ISO_CONTEXT_STATUSES)[number];

const DAY_MS = 24 * 60 * 60 * 1000;

/** Live = still on the register (active or being monitored); closed is retired. */
const isLiveIssue = (status: string) => status !== "closed";

const isThreat = (nature: string) => nature === "threat" || nature === "both";
const isOpportunity = (nature: string) =>
  nature === "opportunity" || nature === "both";

/** An issue whose review date has passed is overdue for re-verification. */
export function contextReviewOverdue(
  nextReviewDate: Date | null,
  now: Date,
): boolean {
  return !!nextReviewDate && nextReviewDate.getTime() < now.getTime();
}

export type ContextLite = {
  context: string;
  nature: string;
  status: string;
  implication: string | null;
  nextReviewDate: Date | null;
};

export type ContextRollup = {
  total: number;
  /** Live issues (the register currently in operation). */
  live: number;
  /** Live internal issues (clause 4.1 internal context). */
  internal: number;
  /** Live external issues (clause 4.1 external context). */
  external: number;
  /** Live issues posing a threat (nature threat or both). */
  threats: number;
  /** Live issues offering an opportunity (nature opportunity or both). */
  opportunities: number;
  /** Live issues whose implication for the ISMS is documented. */
  addressed: number;
  /** Live issues with no documented implication yet (a gap to close). */
  unaddressed: number;
  /** Live issues whose periodic review date has passed. */
  overdueReviews: number;
  /** % of live issues whose implication is documented. */
  addressedPct: number;
  /** At least one live issue is on the register (4.1 context captured). */
  hasRegister: boolean;
  /** Both internal AND external issues are present (4.1 wants both sides). */
  balanced: boolean;
};

export function contextRollup(
  rows: ContextLite[],
  now: Date = new Date(),
): ContextRollup {
  let live = 0;
  let internal = 0;
  let external = 0;
  let threats = 0;
  let opportunities = 0;
  let addressed = 0;
  let overdueReviews = 0;
  for (const i of rows) {
    if (!isLiveIssue(i.status)) continue;
    live++;
    if (i.context === "internal") internal++;
    else external++;
    if (isThreat(i.nature)) threats++;
    if (isOpportunity(i.nature)) opportunities++;
    if ((i.implication ?? "").trim()) addressed++;
    if (contextReviewOverdue(i.nextReviewDate, now)) overdueReviews++;
  }
  return {
    total: rows.length,
    live,
    internal,
    external,
    threats,
    opportunities,
    addressed,
    unaddressed: live - addressed,
    overdueReviews,
    addressedPct: live === 0 ? 0 : Math.round((addressed / live) * 100),
    hasRegister: live > 0,
    balanced: internal > 0 && external > 0,
  };
}

/**
 * Forward-looking ISMS-calendar entries: each live issue with a next-review
 * date becomes a "context_review" item. Overdue when past, due within
 * `soonWindowDays`, otherwise upcoming. Closed or no-date issues are skipped.
 */
export function contextReviewItems(
  rows: {
    id: string;
    title: string;
    ownerRole: string | null;
    status: string;
    nextReviewDate: Date | null;
  }[],
  now: Date,
  soonWindowDays = 30,
): CalendarItem[] {
  const items: CalendarItem[] = [];
  const soonMs = soonWindowDays * DAY_MS;
  for (const i of rows) {
    if (!isLiveIssue(i.status) || !i.nextReviewDate) continue;
    const delta = i.nextReviewDate.getTime() - now.getTime();
    const status: IsoObligationStatus =
      delta < 0 ? "overdue" : delta <= soonMs ? "due" : "upcoming";
    items.push({
      id: `context-${i.id}`,
      type: "context_review",
      title: `Context issue review: ${i.title}`,
      ownerRole: i.ownerRole,
      dueDate: i.nextReviewDate,
      status,
    });
  }
  return items;
}

/** Titles of live issues (newest-first order preserved) — feeds the ISMS Manual 4.1. */
export function liveContextTitles(
  rows: { title: string; status: string }[],
): string[] {
  return rows.filter((r) => isLiveIssue(r.status)).map((r) => r.title.trim());
}
