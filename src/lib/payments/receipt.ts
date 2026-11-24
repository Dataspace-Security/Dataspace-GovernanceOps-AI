import { parseSubscriptionOrderId } from "@/lib/payments/subscription-order";

/**
 * One-time order receipts (Cashfree `order_id`).
 *
 *   sub_<planKey>_<mo|yr>_<orgRef>_<unique>          legacy subscription orders
 *   fwk_<frameworkKey>_<trial|buy>_<orgRef>_<unique>  framework add-on purchases
 *
 * Framework keys contain underscores (`sebi_cscrf`, `iso_27001`), so the
 * framework receipt is parsed from the end: the last three segments are
 * always `<mode>_<orgRef>_<unique>`.
 */
export type ParsedReceipt =
  | {
      kind: "subscription";
      orgRef: string;
      planKey: "starter" | "professional" | "enterprise";
      billingCycle: "monthly" | "annual";
    }
  | {
      kind: "framework";
      orgRef: string;
      frameworkKey: string;
      mode: "trial" | "buy";
    };

export function parseReceipt(receipt: string): ParsedReceipt | null {
  const parts = receipt.split("_");
  if (parts.length < 4) return null;

  if (parts[0] === "sub") {
    const parsed = parseSubscriptionOrderId(receipt);
    if (!parsed) return null;
    return {
      kind: "subscription",
      orgRef: parsed.orgRef,
      planKey: parsed.planKey,
      billingCycle: parsed.billingCycle,
    };
  }

  if (parts[0] === "fwk" && parts.length >= 5) {
    const orgRef = parts[parts.length - 2]!;
    const mode = parts[parts.length - 3]!;
    const frameworkKey = parts.slice(1, parts.length - 3).join("_");
    if (!orgRef || !frameworkKey || (mode !== "trial" && mode !== "buy"))
      return null;
    return { kind: "framework", orgRef, frameworkKey, mode };
  }

  return null;
}

/** Cashfree reports amounts in rupees (decimal); the app stores paise. */
export function rupeesToPaise(amount: unknown): number {
  const n = Number(amount ?? 0);
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
}
