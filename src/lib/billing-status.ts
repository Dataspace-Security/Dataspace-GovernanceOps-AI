import type { SubscriptionStatus } from "@prisma/client";

// Pure billing/payments status logic — no DB, no env reads — so subscription
// lifecycle transitions and plan re-gating are unit-testable.

/** Subscription statuses that grant the paid plan. */
export const ACTIVE_STATUSES = new Set<SubscriptionStatus>([
  "active",
  "trialing",
]);

export function grantsPaidPlan(status: string): boolean {
  return ACTIVE_STATUSES.has(status as SubscriptionStatus);
}

/**
 * True when a subscription grants paid features RIGHT NOW: an active/trialing
 * status AND, for manual comp grants with an expiry set, not yet past that date,
 * AND, for trial subscriptions, not yet past the trial end date.
 */
/**
 * Days of continued access after `currentPeriodEnd` for an Autopay mandate
 * whose renewal debit has not been confirmed yet (bank retries, delayed
 * webhooks). After this the org drops to Free until a renewal is recorded.
 */
export const RENEWAL_GRACE_DAYS = 3;

export function grantIsActive(
  sub: {
    status: string;
    compExpiresAt?: Date | string | null;
    trialEndsAt?: Date | string | null;
    currentPeriodEnd?: Date | string | null;
    pendingPlanKey?: string | null;
    /** Set for real Cashfree Autopay mandates; null for manual/comp grants. */
    cashfreeSubscriptionId?: string | null;
  },
  now: Date,
): boolean {
  // Canceled subscriptions keep access until the period ends.
  if (sub.status === "canceled") {
    if (sub.currentPeriodEnd) {
      const end = new Date(sub.currentPeriodEnd).getTime();
      if (Number.isFinite(end) && end > now.getTime()) return true;
    }
    return false;
  }

  // A failed renewal (past_due) keeps access during the grace window so the
  // customer can fix the payment method; after that it lapses like any
  // unrenewed mandate.
  if (sub.status === "past_due") {
    if (!sub.currentPeriodEnd) return false;
    const end = new Date(sub.currentPeriodEnd).getTime();
    const graceEnd = end + RENEWAL_GRACE_DAYS * 24 * 60 * 60 * 1000;
    return Number.isFinite(end) && graceEnd > now.getTime();
  }

  if (!grantsPaidPlan(sub.status)) return false;
  if (sub.compExpiresAt) {
    const end = new Date(sub.compExpiresAt).getTime();
    if (Number.isFinite(end) && end <= now.getTime()) return false;
  }
  // trialEndsAt only gates while status is still "trialing".
  // After purchase we keep a past trialEndsAt as a "trial used" marker —
  // that must NOT revoke an active paid plan.
  if (sub.status === "trialing" && sub.trialEndsAt) {
    const trialEnd = new Date(sub.trialEndsAt).getTime();
    if (Number.isFinite(trialEnd) && trialEnd <= now.getTime()) return false;
  }
  // When currentPeriodEnd is set, enforce it. For Autopay mandates we allow a
  // short grace period; for manual / comp grants (no mandate) the period end
  // is strict — this closes the loophole where legacy one-time orders and
  // Super Admin grants kept access forever without a mandate.
  if (sub.currentPeriodEnd) {
    const end = new Date(sub.currentPeriodEnd).getTime();
    if (!Number.isFinite(end)) return true;
    if (sub.cashfreeSubscriptionId) {
      const graceEnd = end + RENEWAL_GRACE_DAYS * 24 * 60 * 60 * 1000;
      if (graceEnd <= now.getTime()) return false;
    } else if (end <= now.getTime()) {
      return false;
    }
  }
  return true;
}
