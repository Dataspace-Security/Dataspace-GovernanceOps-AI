import { NextResponse } from "next/server";

/**
 * Cashfree posts subscription authorization fields to the configured return
 * URL. The webhook remains the source of truth; this redirect only lets the
 * billing page perform an immediate server-side status reconciliation.
 *
 * Always bounce users back to NEXT_PUBLIC_APP_URL (usually localhost in dev)
 * so a Cloudflare tunnel return URL does not leave the browser on the tunnel
 * origin (which breaks Next.js HMR websockets).
 */
function billingAppOrigin(req: Request) {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(
    /\/+$/,
    "",
  );
  if (configured) return configured;
  return new URL(req.url).origin;
}

export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const origin = billingAppOrigin(req);
  if (!form) {
    return NextResponse.redirect(
      new URL("/en/billing?cf_status=FAILED", origin),
      303,
    );
  }

  const subscriptionId = String(
    form.get("cf_subscriptionId") ??
      form.get("subscription_id") ??
      form.get("cf_subscription_id") ??
      "",
  ).trim();
  const status = String(form.get("cf_status") ?? "").toUpperCase();
  const checkoutStatus = String(
    form.get("cf_checkoutStatus") ?? form.get("cf_checkout_status") ?? "",
  ).toUpperCase();
  const result =
    status === "ACTIVE" ||
    status === "BANK_APPROVAL_PENDING" ||
    checkoutStatus.startsWith("SUCCESS")
      ? "SUBSCRIPTION"
      : status || checkoutStatus || "FAILED";
  const target = new URL("/en/billing", origin);
  target.searchParams.set("cf_status", result);
  if (subscriptionId)
    target.searchParams.set("subscription_id", subscriptionId);
  return NextResponse.redirect(target, 303);
}
