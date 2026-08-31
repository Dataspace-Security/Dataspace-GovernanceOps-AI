import { useState, useEffect } from "react";
import type { SubscriptionStatus, PlanKey } from "@prisma/client";
import { getTrialInfo } from "@/lib/trial";

type PlanInfo = {
  key: string;
  name: string;
  status: string;
  currentPeriodEnd: string | null;
  trialEndsAt: string | null;
  pendingPlanKey?: string | null;
};

/**
 * Top trial strip should only appear when the org has not purchased a plan yet:
 * - Free, never started trial → "Start trial"
 * - Trialing with no pending purchase → countdown
 * - Trial expired on Free → expired CTA
 *
 * Hide when a paid plan is active, or a plan was purchased during trial
 * (pendingPlanKey set — activates after trial ends).
 */
export function useTrialInfo() {
  const [isTrialing, setIsTrialing] = useState(false);
  const [daysRemaining, setDaysRemaining] = useState<number | null>(null);
  const [expired, setExpired] = useState(false);
  const [endsAt, setEndsAt] = useState<string | null>(null);
  const [planKey, setPlanKey] = useState<string | undefined>(undefined);
  const [planPurchased, setPlanPurchased] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function fetchPlan() {
      try {
        const res = await fetch("/api/billing/plan");
        if (!res.ok) return;

        if (cancelled) return;

        const plan = (await res.json()) as PlanInfo;
        if (!plan) return;

        const pending =
          typeof plan.pendingPlanKey === "string" &&
          plan.pendingPlanKey.length > 0 &&
          plan.pendingPlanKey !== "free";
        const paidActive =
          plan.status === "active" &&
          plan.key !== "free" &&
          plan.key !== undefined;

        setPlanKey(plan.key);
        setPlanPurchased(pending || paidActive);

        const info = getTrialInfo({
          status:
            plan.status === "free"
              ? "active"
              : (plan.status as import("@prisma/client").SubscriptionStatus),
          trialEndsAt: plan.trialEndsAt ? new Date(plan.trialEndsAt) : null,
          planKey: plan.key as PlanKey,
        });

        if (!cancelled) {
          // If they already bought a plan, suppress trial strip entirely.
          if (pending || paidActive) {
            setIsTrialing(false);
            setDaysRemaining(null);
            setExpired(false);
            setEndsAt(null);
          } else {
            setIsTrialing(info.isTrialing);
            setDaysRemaining(info.daysRemaining);
            setExpired(info.expired);
            setEndsAt(info.endsAt);
          }
        }
      } catch (error) {
        console.error("Failed to fetch trial info:", error);
      }
    }

    fetchPlan();
    const interval = setInterval(fetchPlan, 60 * 60 * 1000);
    const onFocus = () => fetchPlan();
    window.addEventListener("focus", onFocus);

    return () => {
      cancelled = true;
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, []);

  return {
    isTrialing,
    daysRemaining,
    expired,
    endsAt,
    planKey,
    planPurchased,
  };
}
