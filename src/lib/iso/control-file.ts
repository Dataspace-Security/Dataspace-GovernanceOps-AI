// Pure evidence-freshness logic for the ISO control file. No DB/auth imports —
// `now` is injected for testability. The control-file DB aggregation lives in
// the /iso/soa/[code] page (a server component).

import type { CalendarItem } from "./obligations";

export type Freshness = "current" | "expiring" | "expired" | "none";

/** Days before expiry within which evidence is flagged "expiring". */
export const EXPIRING_WINDOW_DAYS = 30;

/**
 * Classify one evidence item by its validUntil date:
 * - none     → no expiry/next-review date set
 * - expired  → past its validUntil
 * - expiring → within EXPIRING_WINDOW_DAYS of validUntil
 * - current  → comfortably in date
 */
export function evidenceFreshness(
  validUntil: Date | null,
  now: Date,
): Freshness {
  if (!validUntil) return "none";
  // A malformed/Invalid Date is treated as "no expiry set" rather than silently
  // counting as current — keeps the stale rollup honest.
  if (Number.isNaN(validUntil.getTime())) return "none";
  // The date is the last valid day, so grace runs to the end of that day (UTC) —
  // avoids a same-day item flipping to "expired" intraday for non-UTC users.
  const deadline = validUntil.getTime() + 86_400_000 - 1;
  const ms = deadline - now.getTime();
  if (ms < 0) return "expired";
  if (ms <= EXPIRING_WINDOW_DAYS * 86_400_000) return "expiring";
  return "current";
}

export type FreshnessRollup = {
  total: number;
  current: number;
  expiring: number;
  expired: number;
  none: number;
  /** Items needing attention before a surveillance audit (expired + expiring). */
  stale: number;
};

export function freshnessRollup(
  items: { validUntil: Date | null }[],
  now: Date,
): FreshnessRollup {
  const r: FreshnessRollup = {
    total: items.length,
    current: 0,
    expiring: 0,
    expired: 0,
    none: 0,
    stale: 0,
  };
  for (const it of items) {
    const f = evidenceFreshness(it.validUntil, now);
    r[f]++;
    if (f === "expired" || f === "expiring") r.stale++;
  }
  return r;
}

export const FRESHNESS_TONE: Record<Freshness, "ok" | "risk" | "bad" | "idle"> =
  {
    current: "ok",
    expiring: "risk",
    expired: "bad",
    none: "idle",
  };

export const FRESHNESS_LABEL: Record<Freshness, string> = {
  current: "Current",
  expiring: "Expiring",
  expired: "Expired",
  none: "No expiry",
};

/**
 * Derive forward-looking ISMS-calendar entries from evidence with a next-review
 * date: an expired item is an overdue review, an expiring one is due, otherwise
 * upcoming. Evidence with no validUntil is skipped (nothing scheduled).
 */
export function evidenceReviewItems(
  evidence: {
    id: string;
    controlCode: string;
    label: string;
    validUntil: Date | null;
  }[],
  now: Date,
): CalendarItem[] {
  const items: CalendarItem[] = [];
  for (const ev of evidence) {
    const f = evidenceFreshness(ev.validUntil, now);
    if (f === "none" || !ev.validUntil) continue;
    items.push({
      id: `ev-${ev.id}`,
      type: "evidence_review",
      title: `Evidence review: ${ev.label} (${ev.controlCode})`,
      ownerRole: null,
      dueDate: ev.validUntil,
      status:
        f === "expired" ? "overdue" : f === "expiring" ? "due" : "upcoming",
    });
  }
  return items;
}
