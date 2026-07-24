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

/**
 * Create a Razorpay order. Returns the order id + metadata needed by the
 * frontend Checkout modal. Throws if Razorpay is unreachable.
 */
export async function createOrder(args: {
  amount: number; // paise
  currency?: string;
  receipt: string;
  notes?: Record<string, string>;
}): Promise<{
  id: string;
  amount: number;
  currency: string;
  keyId: string;
  status: string;
}> {
  const rzp = getRazorpay();
  if (!rzp) throw new Error("Razorpay is not configured");
  const order = await rzp.orders.create({
    amount: args.amount,
    currency: args.currency ?? "INR",
    receipt: args.receipt,
    payment_capture: true,
    notes: args.notes,
  });
  const amountNum = Number(order.amount);
  return {
    id: order.id,
    amount: amountNum,
    currency: order.currency,
    keyId: keyId!,
    status: order.status,
  };
}

function timingSafeEqual(a: string, b: string) {
  const ba = Buffer.from(a, "hex");
  const bb = Buffer.from(b, "hex");
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

