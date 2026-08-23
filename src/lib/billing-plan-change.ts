import type { PlanKey } from "@prisma/client";

/** Ordered tiers used for upgrade / downgrade checks. */
export const PLAN_TIER_ORDER: PlanKey[] = [
  "free",
  "starter",
  "professional",
  "enterprise",
];

export function planTierRank(planKey: string): number {
  const idx = PLAN_TIER_ORDER.indexOf(planKey as PlanKey);
  return idx === -1 ? -1 : idx;
}

export type PlanChangeKind = "same" | "upgrade" | "downgrade";

export type BillingCycle = "monthly" | "annual";

export type PlanSelectionKind =
  | "current"
  | "same-plan-other-cycle"
  | "upgrade"
  | "downgrade";

export function normalizeBillingCycle(
  cycle: string | null | undefined,
): BillingCycle | null {
  if (cycle === "monthly" || cycle === "annual") return cycle;
  return null;
}

/** Compare two plan keys for billing change eligibility. */
export function classifyPlanChange(
  fromKey: string,
  toKey: string,
): PlanChangeKind {
  if (fromKey === toKey) return "same";
  const from = planTierRank(fromKey);
  const to = planTierRank(toKey);
  if (from === -1 || to === -1) {
    return to > from ? "upgrade" : "downgrade";
  }
  if (to > from) return "upgrade";
  if (to < from) return "downgrade";
  return "same";
}

/**
 * Full checkout eligibility including billing cycle.
 * Same tier + different cycle is blocked (not a new purchase).
 */
export function classifyPlanSelection(
  fromKey: string,
  fromCycle: string | null | undefined,
  toKey: string,
  toCycle: BillingCycle,
): PlanSelectionKind {
  const tierChange = classifyPlanChange(fromKey, toKey);
  if (tierChange === "downgrade") return "downgrade";
  if (tierChange === "upgrade") return "upgrade";

  const activeCycle = normalizeBillingCycle(fromCycle);
  if (activeCycle && activeCycle !== toCycle) {
    return "same-plan-other-cycle";
  }
  return "current";
}

/** Returns an error message when a plan change is not allowed, otherwise null. */
export function planChangeBlockedReason(
  fromKey: string,
  toKey: string,
  fromCycle?: string | null,
  toCycle?: BillingCycle,
): string | null {
  const tierChange = classifyPlanChange(fromKey, toKey);
  if (tierChange === "same") {
    const activeCycle = normalizeBillingCycle(fromCycle);
    if (
      activeCycle &&
      toCycle &&
      activeCycle !== toCycle
    ) {
      return `You're already on ${toKey} (${activeCycle}). Contact support to switch billing cycle.`;
    }
    return "You are already on this plan.";
  }
  if (tierChange === "downgrade") {
    return "Downgrades are not available online. Contact support to change your plan.";
  }
  return null;
}
