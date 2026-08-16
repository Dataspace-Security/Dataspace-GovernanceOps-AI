import type { Subscription } from "@prisma/client";

export type TrialInfo = {
  isTrialing: boolean;
  daysRemaining: number | null;
  expired: boolean;
};

export type TrialUrgency = "critical" | "warning" | "normal" | null;

/**
 * Map remaining days to a UI urgency level used by the TrialBanner.
 */
export function getTrialUrgency(daysRemaining: number | null): TrialUrgency {
  if (daysRemaining === null) return null;
  if (daysRemaining <= 3) return "critical";
  if (daysRemaining <= 7) return "warning";
  return "normal";
}

/**
 * Computes the trial status for a subscription.
 * Returns TrialInfo with days remaining, or null if not trialing.
 */
export function getTrialInfo(
  subscription: Pick<Subscription, "status" | "trialEndsAt">,
): TrialInfo {
  if (subscription.status !== "trialing" || !subscription.trialEndsAt) {
    return { isTrialing: false, daysRemaining: null, expired: false };
  }
  const now = new Date();
  const end = new Date(subscription.trialEndsAt);
  const remainingMs = end.getTime() - now.getTime();
  const daysRemaining = Math.max(0, Math.ceil(remainingMs / (1000 * 60 * 60 * 24)));
  return {
    isTrialing: true,
    daysRemaining,
    expired: daysRemaining === 0,
  };
}
