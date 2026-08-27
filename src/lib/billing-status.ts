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
export function grantIsActive(
  sub: {
    status: string;
    compExpiresAt?: Date | string | null;
    trialEndsAt?: Date | string | null;
    currentPeriodEnd?: Date | string | null;
    pendingPlanKey?: string | null;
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
  return true;
}
