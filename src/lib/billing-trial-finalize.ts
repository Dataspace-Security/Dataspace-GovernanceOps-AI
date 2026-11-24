import type { PlanKey } from "@prisma/client";
import { parseMandateId } from "@/lib/payments/mandate-id";

/**
 * API-01 (docs/review/2026-11-22): decide what happens when a free trial ends.
 *
 * A pending *paid* plan activates only if a real Cashfree Autopay mandate for
 * that plan exists (recorded when the purchase was authorised). A downgrade
 * scheduled during the trial writes `pendingPlanKey` with **no** mandate, so
 * it must fall to Free — a paid plan that was never paid for must not become
 * active. Pure and DB-free so it is unit-testable.
 */
export function trialFinalizationOutcome(args: {
  pendingPlanKey: string | null;
  cashfreeSubscriptionId: string | null;
}): { activate: boolean; planKey: PlanKey } {
  const { pendingPlanKey, cashfreeSubscriptionId } = args;

  const isPaid =
    pendingPlanKey === "starter" ||
    pendingPlanKey === "professional" ||
    pendingPlanKey === "enterprise";

  // The mandate id encodes the plan it was created for; only a mandate for the
  // same plan authorises activation of that pending plan.
  const mandate = parseMandateId(cashfreeSubscriptionId);
  if (isPaid && mandate && mandate.planKey === pendingPlanKey) {
    return { activate: true, planKey: pendingPlanKey as PlanKey };
  }
  return { activate: false, planKey: "free" };
}
