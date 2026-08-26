import type { Subscription } from "@prisma/client";
import { TRIAL_DURATION_DAYS } from "@/lib/billing-constants";

export type TrialInfo = {
  isTrialing: boolean;
  daysRemaining: number | null;
  expired: boolean;
  /** ISO timestamp of trial end when known (active or expired). */
  endsAt: string | null;
};

export type TrialUrgency = "critical" | "warning" | "normal" | null;

/**
 * Map remaining days to a UI urgency level used by the TrialBanner.
 * Tuned for a 7-day trial window.
 */
export function getTrialUrgency(daysRemaining: number | null): TrialUrgency {
  if (daysRemaining === null) return null;
  if (daysRemaining <= 2) return "critical";
  if (daysRemaining <= 4) return "warning";
  return "normal";
}

export { TRIAL_DURATION_DAYS };

/**
 * Computes the trial status for a subscription.
 *
 * - Active trial: status=trialing and trialEndsAt in the future
 * - Expired: trialEndsAt in the past (even if cron already moved the org to Free)
 * - Never started: no trialEndsAt / not trialing
 */
export function getTrialInfo(
  subscription: Pick<Subscription, "status" | "trialEndsAt" | "planKey">,
): TrialInfo {
  const now = Date.now();
  const endsAtIso = subscription.trialEndsAt
    ? new Date(subscription.trialEndsAt).toISOString()
    : null;

  // Paid (non-free) active subscription — trial is consumed; never show expired banner.
  const onPaidPlan =
    subscription.planKey !== "free" &&
    (subscription.status === "active" || subscription.status === "canceled");

  if (subscription.trialEndsAt) {
    const end = new Date(subscription.trialEndsAt).getTime();
    if (Number.isFinite(end) && end <= now) {
      if (onPaidPlan) {
        return {
          isTrialing: false,
          daysRemaining: null,
          expired: false,
          endsAt: null,
        };
      }
      return {
        isTrialing: false,
        daysRemaining: 0,
        expired: true,
        endsAt: endsAtIso,
      };
    }
  }

  if (subscription.status !== "trialing" || !subscription.trialEndsAt) {
    return {
      isTrialing: false,
      daysRemaining: null,
      expired: false,
      endsAt: null,
    };
  }

  const end = new Date(subscription.trialEndsAt).getTime();
  const remainingMs = end - now;
  const daysRemaining = Math.max(
    0,
    Math.ceil(remainingMs / (1000 * 60 * 60 * 24)),
  );

  if (daysRemaining === 0) {
    if (onPaidPlan) {
      return {
        isTrialing: false,
        daysRemaining: null,
        expired: false,
        endsAt: null,
      };
    }
    return {
      isTrialing: false,
      daysRemaining: 0,
      expired: true,
      endsAt: endsAtIso,
    };
  }

  return {
    isTrialing: true,
    daysRemaining,
    endsAt: endsAtIso,
    expired: false,
  };
}

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

/**
 * Format a trial end date for banners (e.g. "2 Sep 2026").
 * Uses fixed English month names + UTC so SSR and the browser always match
 * (avoids hydration mismatches from toLocaleDateString).
 */
export function formatTrialEndDate(
  endsAt: string | Date | null | undefined,
): string | null {
  if (!endsAt) return null;
  const d = endsAt instanceof Date ? endsAt : new Date(endsAt);
  if (!Number.isFinite(d.getTime())) return null;
  return `${d.getUTCDate()} ${SHORT_MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}
