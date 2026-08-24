import type { SubscriptionStatus } from "@prisma/client";

// Pure billing/payments status logic — no DB, no env reads — so subscription
// lifecycle transitions, plan re-gating and Razorpay go-live readiness are all
// unit-testable.

/** Razorpay subscription webhook event → our SubscriptionStatus. */
export const SUBSCRIPTION_EVENT_STATUS: Record<string, SubscriptionStatus> = {
  "subscription.activated": "active",
  "subscription.charged": "active",
  "subscription.authenticated": "trialing",
  // "pending" means the subscription is created but not yet activated by the
  // customer. Map to trialing (not past_due) so the org retains access while
  // they complete payment authentication — past_due would immediately strip
  // paid features.
  "subscription.pending": "trialing",
  "subscription.halted": "past_due",
  "subscription.cancelled": "canceled",
  "subscription.completed": "canceled",
};

/** Statuses that grant the paid plan; anything else re-gates the org to Free. */
export const ACTIVE_STATUSES = new Set<SubscriptionStatus>([
  "active",
  "trialing",
]);

export function statusFromEvent(
  event: string | undefined | null,
): SubscriptionStatus | undefined {
  return event ? SUBSCRIPTION_EVENT_STATUS[event] : undefined;
}

/**
 * True when a subscription grants paid features RIGHT NOW: an active/trialing
 * status AND, for manual comp grants with an expiry set, not yet past that date,
 * AND, for trial subscriptions, not yet past the trial end date.
 * `compExpiresAt` is null for every normal (Razorpay / perpetual comp) grant, so
 * this only ever lapses a grant a Super Admin deliberately time-boxed.
 * `trialEndsAt` is null for every non-trial subscription, so this only lapses
 * signup trials after the 15-day window expires.
 */
export function grantIsActive(
  sub: {
    status: string;
    compExpiresAt?: Date | string | null;
    trialEndsAt?: Date | string | null;
    currentPeriodEnd?: Date | string | null;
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
  // NEW: trial expiry check — a signup trial lapses after trialEndsAt.
  if (sub.trialEndsAt) {
    const trialEnd = new Date(sub.trialEndsAt).getTime();
    if (Number.isFinite(trialEnd) && trialEnd <= now.getTime()) return false;
  }
  return true;
}

/** True when a subscription status entitles the org to its paid plan features. */
export function grantsPaidPlan(status: string): boolean {
  return ACTIVE_STATUSES.has(status as SubscriptionStatus);
}

// ── Razorpay go-live readiness (pure) ─────────────────────────

export type RazorpayMode = "live" | "test" | "disabled";

export function razorpayModeFor(
  keyId?: string | null,
  keySecret?: string | null,
): RazorpayMode {
  if (!keyId || !keySecret) return "disabled";
  return keyId.startsWith("rzp_live_") ? "live" : "test";
}

/** Returns the blocking issues that must be resolved before going live. */
export function goLiveIssues(env: {
  keyId?: string | null;
  keySecret?: string | null;
  webhookSecret?: string | null;
  publicKeyId?: string | null;
}): string[] {
  const issues: string[] = [];
  if (!env.keyId || !env.keySecret) {
    issues.push("RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET are not set.");
  } else if (!env.keyId.startsWith("rzp_live_")) {
    issues.push("Using TEST keys (rzp_test_) — switch to rzp_live_ keys.");
  }
  if (!env.webhookSecret) {
    issues.push(
      "RAZORPAY_WEBHOOK_SECRET is not set — webhook signature checks reject every event.",
    );
  }
  if (!env.publicKeyId) {
    issues.push(
      "NEXT_PUBLIC_RAZORPAY_KEY_ID is not set — the checkout widget cannot initialise.",
    );
  }
  return issues;
}
