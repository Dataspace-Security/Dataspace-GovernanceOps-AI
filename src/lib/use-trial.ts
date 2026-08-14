import { useState, useEffect } from "react";

type PlanInfo = {
  key: string;
  name: string;
  status: string;
  currentPeriodEnd: string | null;
  trialEndsAt: string | null;
};

export function useTrialInfo() {
  const [isTrialing, setIsTrialing] = useState(false);
  const [daysRemaining, setDaysRemaining] = useState<number | null>(null);
  const [planKey, setPlanKey] = useState<string | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;

    async function fetchPlan() {
      try {
        const res = await fetch("/api/billing/plan");
        if (!res.ok) return;

        if (cancelled) return;

        const plan = (await res.json()) as PlanInfo;
        if (!plan) return;

        setPlanKey(plan.key);

        const isTrialingNow = plan.status === "trialing";

        if (isTrialingNow && plan.trialEndsAt) {
          const end = new Date(plan.trialEndsAt);
          const now = new Date();
          const diff = end.getTime() - now.getTime();
          const dayMs = 1000 * 60 * 60 * 24;
          const daysLeft = Math.ceil(diff / dayMs);

          if (!cancelled) {
            setIsTrialing(true);
            setDaysRemaining(daysLeft > 0 ? daysLeft : 0);
          }
        }
      } catch (error) {
        console.error("Failed to fetch trial info:", error);
      }
    }

    fetchPlan();
    const interval = setInterval(fetchPlan, 24 * 60 * 60 * 1000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  return { isTrialing, daysRemaining, planKey };
}
