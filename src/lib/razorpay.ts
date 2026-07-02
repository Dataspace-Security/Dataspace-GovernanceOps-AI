import crypto from "node:crypto";
import Razorpay from "razorpay";
import {
  razorpayModeFor,
  goLiveIssues,
  type RazorpayMode,
} from "@/lib/billing-status";

const keyId = process.env.RAZORPAY_KEY_ID;
const keySecret = process.env.RAZORPAY_KEY_SECRET;

export const paymentsEnabled = Boolean(keyId && keySecret);
export const publicKeyId =
  process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID ?? keyId ?? "";

/** Current Razorpay mode: live (rzp_live_), test (rzp_test_), or disabled. */
export function razorpayMode(): RazorpayMode {
  return razorpayModeFor(keyId, keySecret);
}

/** Go-live readiness — blocking issues to resolve before accepting real payments. */
export function goLiveChecklist(): { ok: boolean; issues: string[] } {
  const issues = goLiveIssues({
    keyId,
    keySecret,
    webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET,
    publicKeyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
  });
  return { ok: issues.length === 0, issues };
}

/** Returns a Razorpay client, or null when keys are not configured. */
export function getRazorpay(): Razorpay | null {
  if (!keyId || !keySecret) return null;
  return new Razorpay({ key_id: keyId, key_secret: keySecret });
}

/** Verifies the checkout callback signature (order_id|payment_id). */
export function verifyPaymentSignature(
  orderId: string,
  paymentId: string,
  signature: string,
) {
  if (!keySecret) return false;
  const expected = crypto
    .createHmac("sha256", keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");
  return timingSafeEqual(expected, signature);
}

/** Verifies an inbound webhook payload against the webhook secret. */
export function verifyWebhookSignature(rawBody: string, signature: string) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return false;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(rawBody)
    .digest("hex");
  return timingSafeEqual(expected, signature);
}

function timingSafeEqual(a: string, b: string) {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}
