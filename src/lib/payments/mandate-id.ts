import type { BillingCycle } from "@prisma/client";

/**
 * Merchant-side id for a Cashfree Autopay subscription (mandate).
 *
 * Format: `sub_<planKey>_<mo|yr>_<last 8 of orgId>_<unique>` (≤ 50 chars).
 * The plan and cycle are encoded so authorisation callbacks and webhooks can
 * activate the *purchased* plan without trusting mutable DB state — a
 * mandate that was never authorised must never change the org's plan.
 *
 * Older mandates used `sub_<planKey>_<org8>_<unique>` (no cycle segment);
 * the parser accepts both.
 */
const PAID_PLAN_KEYS = new Set(["starter", "professional", "enterprise"]);

export type ParsedMandateId = {
  planKey: "starter" | "professional" | "enterprise";
  /** null for legacy ids that did not encode the cycle. */
  billingCycle: BillingCycle | null;
  orgSuffix: string;
};

export function buildMandateId(args: {
  planKey: string;
  billingCycle: BillingCycle;
  orgId: string;
  unique?: string;
}): string {
  const cycle = args.billingCycle === "annual" ? "yr" : "mo";
  const unique = args.unique ?? Date.now().toString(36);
  return `sub_${args.planKey}_${cycle}_${args.orgId.slice(-8)}_${unique}`.slice(
    0,
    50,
  );
}

export function parseMandateId(
  id: string | null | undefined,
): ParsedMandateId | null {
  if (!id) return null;
  const parts = id.split("_");
  if (parts[0] !== "sub" || parts.length < 4) return null;
  const planKey = parts[1];
  if (!PAID_PLAN_KEYS.has(planKey)) return null;

  if (parts.length >= 5 && (parts[2] === "mo" || parts[2] === "yr")) {
    return {
      planKey: planKey as ParsedMandateId["planKey"],
      billingCycle: parts[2] === "yr" ? "annual" : "monthly",
      orgSuffix: parts[3],
    };
  }
  return {
    planKey: planKey as ParsedMandateId["planKey"],
    billingCycle: null,
    orgSuffix: parts[2],
  };
}
