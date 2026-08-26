/**
 * Helpers for subscription Cashfree order ids / receipts.
 *
 * Format: sub_<planKey>_<mo|yr>_<orgIdOrSuffix>_<unique>
 * Newer orders embed the full org cuid; older ones used the last 8 chars.
 */

export type ParsedSubscriptionOrder = {
  planKey: "starter" | "professional" | "enterprise";
  billingCycle: "monthly" | "annual";
  orgRef: string;
};

const PAID_PLAN_KEYS = new Set(["starter", "professional", "enterprise"]);

export function parseSubscriptionOrderId(
  orderId: string,
): ParsedSubscriptionOrder | null {
  const parts = orderId.split("_");
  if (parts.length < 5 || parts[0] !== "sub") return null;

  const planKey = parts[1];
  const cycle = parts[2];
  // org may itself contain underscores in theory; unique is always the last segment.
  const orgRef = parts.slice(3, -1).join("_");
  if (!orgRef || !PAID_PLAN_KEYS.has(planKey)) return null;

  const billingCycle =
    cycle === "yr" ? "annual" : cycle === "mo" ? "monthly" : null;
  if (!billingCycle) return null;

  return {
    planKey: planKey as ParsedSubscriptionOrder["planKey"],
    billingCycle,
    orgRef,
  };
}

/** True when the order's org ref matches this org (full id or legacy 8-char suffix). */
export function orderBelongsToOrg(orgRef: string, orgId: string): boolean {
  return orgRef === orgId || orgId.endsWith(orgRef);
}

export function buildSubscriptionOrderId(args: {
  planKey: string;
  billingCycle: "monthly" | "annual";
  orgId: string;
  uniqueId?: string;
}): string {
  const shortCycle = args.billingCycle === "annual" ? "yr" : "mo";
  const uniqueId =
    args.uniqueId ?? Date.now().toString(36).slice(-4);
  // Prefer full org id so webhooks can activate without a DB lookup by suffix.
  return `sub_${args.planKey}_${shortCycle}_${args.orgId}_${uniqueId}`;
}
