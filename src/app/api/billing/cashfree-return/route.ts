import { NextResponse } from "next/server";

/**
 * Cashfree posts subscription authorization fields to the configured return
 * URL. The webhook remains the source of truth; this redirect only lets the
 * billing page perform an immediate server-side status reconciliation.
 */
export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  if (!form) {
    return NextResponse.redirect(
      new URL("/en/billing?cf_status=FAILED", req.url),
      303,
    );
  }

  const subscriptionId = String(form.get("cf_subscriptionId") ?? "").trim();
  const status = String(form.get("cf_status") ?? "").toUpperCase();
  const checkoutStatus = String(
    form.get("cf_checkoutStatus") ?? "",
  ).toUpperCase();
  const result =
    status === "ACTIVE" ||
    status === "BANK_APPROVAL_PENDING" ||
    checkoutStatus.startsWith("SUCCESS")
      ? "SUBSCRIPTION"
      : status || checkoutStatus || "FAILED";
  const target = new URL("/en/billing", req.url);
  target.searchParams.set("cf_status", result);
  if (subscriptionId)
    target.searchParams.set("subscription_id", subscriptionId);
  return NextResponse.redirect(target, 303);
}
