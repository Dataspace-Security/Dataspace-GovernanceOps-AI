/**
 * Pure ISO/IEC 27001 supplier / third-party security register logic —
 * Annex A 5.19 (supplier relationships), 5.20 (addressing security within
 * supplier agreements), 5.21 (managing the ICT supply chain), 5.22 (monitoring,
 * review & change management of supplier services) and 5.23 (cloud services).
 *
 * The rollup feeds the supplier page, the dashboard and the audit pack, and the
 * review-due logic drives the ISMS calendar reminders. No prisma/next imports →
 * unit-testable.
 */

import type { CalendarItem } from "./obligations";

export const SUPPLIER_TIERS = ["critical", "high", "medium", "low"] as const;
export type SupplierTier = (typeof SUPPLIER_TIERS)[number];

export const SUPPLIER_DATA_ACCESS = [
  "none",
  "internal",
  "confidential",
  "restricted",
] as const;
export type SupplierDataAccess = (typeof SUPPLIER_DATA_ACCESS)[number];

export const SUPPLIER_CADENCES = [
  "none",
  "quarterly",
  "semiannual",
  "annual",
] as const;
export type SupplierCadence = (typeof SUPPLIER_CADENCES)[number];

export const SUPPLIER_STATUSES = [
  "active",
  "offboarding",
  "terminated",
] as const;
export type SupplierStatus = (typeof SUPPLIER_STATUSES)[number];

/** Criticality ordering — higher = more critical. */
export const tierRank: Record<SupplierTier, number> = {
  critical: 3,
  high: 2,
  medium: 1,
  low: 0,
};

const CADENCE_MONTHS: Record<SupplierCadence, number | null> = {
  none: null,
  quarterly: 3,
  semiannual: 6,
  annual: 12,
};

export const isActiveSupplier = (status: string) => status === "active";

/** "Critical" suppliers for the 5.19 risk lens — critical or high tier. */
export const isCriticalSupplier = (tier: string) =>
  tier === "critical" || tier === "high";

/** Supplier touches sensitive data (confidential or restricted). */
export const accessesSensitiveData = (dataAccess: string) =>
  dataAccess === "confidential" || dataAccess === "restricted";

export const tierLabel = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

function addMonths(d: Date, months: number): Date {
  const r = new Date(d.getTime());
  r.setMonth(r.getMonth() + months);
  return r;
}

/**
 * When the next 5.22 supplier-service review is due, or null when no cadence is
 * set. A supplier on a cadence that has never been reviewed is due immediately.
 */
export function nextSupplierReviewDue(
  lastReviewedAt: Date | null,
  cadence: string,
  now: Date,
): Date | null {
  const months = CADENCE_MONTHS[cadence as SupplierCadence];
  if (months == null) return null;
  if (!lastReviewedAt) return now;
  return addMonths(lastReviewedAt, months);
}

export type SupplierLite = {
  tier: string;
  dataAccess: string;
  agreementInPlace: boolean;
  lastReviewedAt: Date | null;
  reviewCadence: string;
  status: string;
};

/** Is an active supplier's 5.22 review overdue as of `now`? */
export function isSupplierReviewOverdue(s: SupplierLite, now: Date): boolean {
  if (!isActiveSupplier(s.status)) return false;
  const due = nextSupplierReviewDue(s.lastReviewedAt, s.reviewCadence, now);
  return due !== null && due.getTime() <= now.getTime();
}

export type SuppliersRollup = {
  total: number;
  active: number;
  /** Active critical/high-tier suppliers (the 5.19 risk focus). */
  critical: number;
  /** Active suppliers accessing confidential/restricted data. */
  sensitive: number;
  /** Active suppliers with a security agreement in place (5.20). */
  withAgreement: number;
  /** Active suppliers WITHOUT a security agreement — the 5.20 gap. */
  withoutAgreement: number;
  /** % of active suppliers with an agreement (100 when there are none). */
  agreementPct: number;
  /** Active suppliers whose 5.22 review is overdue. */
  overdueReviews: number;
  byTier: { tier: SupplierTier; count: number }[];
  /** At least one active supplier recorded. */
  hasRegister: boolean;
};

export function suppliersRollup(
  suppliers: SupplierLite[],
  now: Date,
): SuppliersRollup {
  let active = 0;
  let critical = 0;
  let sensitive = 0;
  let withAgreement = 0;
  let overdueReviews = 0;
  const tierCount = new Map<string, number>();
  for (const s of suppliers) {
    if (!isActiveSupplier(s.status)) continue;
    active++;
    if (isCriticalSupplier(s.tier)) critical++;
    if (accessesSensitiveData(s.dataAccess)) sensitive++;
    if (s.agreementInPlace) withAgreement++;
    if (isSupplierReviewOverdue(s, now)) overdueReviews++;
    tierCount.set(s.tier, (tierCount.get(s.tier) ?? 0) + 1);
  }
  return {
    total: suppliers.length,
    active,
    critical,
    sensitive,
    withAgreement,
    withoutAgreement: active - withAgreement,
    agreementPct:
      active === 0 ? 100 : Math.round((withAgreement / active) * 100),
    overdueReviews,
    byTier: SUPPLIER_TIERS.map((t) => ({
      tier: t,
      count: tierCount.get(t) ?? 0,
    })).filter((x) => x.count > 0),
    hasRegister: active > 0,
  };
}

/**
 * ISMS-calendar reminders for the next 5.22 supplier-service review. One item
 * per active supplier on a review cadence; status is overdue / due-soon /
 * upcoming relative to `now`. Mirrors the other register review-item helpers.
 */
export function supplierReviewItems(
  suppliers: {
    id: string;
    name: string;
    ownerRole: string | null;
    status: string;
    reviewCadence: string;
    lastReviewedAt: Date | null;
  }[],
  now: Date,
  soonWindowDays = 14,
): CalendarItem[] {
  const items: CalendarItem[] = [];
  const soonMs = soonWindowDays * 24 * 60 * 60 * 1000;
  for (const s of suppliers) {
    if (!isActiveSupplier(s.status)) continue;
    const nextDue = nextSupplierReviewDue(
      s.lastReviewedAt,
      s.reviewCadence,
      now,
    );
    if (nextDue === null) continue; // no cadence → nothing to schedule
    const delta = nextDue.getTime() - now.getTime();
    items.push({
      id: `sup-${s.id}`,
      type: "supplier_review",
      title: `Supplier review due: ${s.name}`,
      ownerRole: s.ownerRole,
      dueDate: nextDue,
      status: delta < 0 ? "overdue" : delta <= soonMs ? "due" : "upcoming",
    });
  }
  return items;
}
