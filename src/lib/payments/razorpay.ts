/**
 * Razorpay payment adapter — wraps the official Razorpay SDK.
 */

import crypto from "node:crypto";
import Razorpay from "razorpay";
import type {
  CreateOrderInput,
  OrderResult,
  ProviderAdapter,
} from "./types";

let cached: { keyId: string; keySecret: string; client: Razorpay } | null =
  null;

function getClient(): Razorpay | null {
  if (cached) return cached.client;
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) return null;
  cached = {
    keyId,
    keySecret,
    client: new Razorpay({ key_id: keyId, key_secret: keySecret }),
  };
  return cached.client;
}

export function getRazorpayAdapter(): ProviderAdapter | null {
  const client = getClient();
  if (!client) return null;
  return {
    async createOrder(input: CreateOrderInput): Promise<OrderResult> {
      const order = await client.orders.create({
        amount: input.amount,
        currency: input.currency,
        receipt: input.receipt,
        notes: input.notes,
        payment_capture: true,
      });
      return {
        orderId: order.id,
        amount: Number(order.amount),
        currency: order.currency,
        checkoutData: { order_id: order.id, key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID ?? "" },
      };
    },
    verifyWebhookSignature(rawBody, signature) {
      const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
      if (!secret) return false;
      const expected = crypto
        .createHmac("sha256", secret)
        .update(rawBody)
        .digest("hex");
      const a = Buffer.from(expected, "hex");
      const b = Buffer.from(signature, "hex");
      if (a.length !== b.length) return false;
      return crypto.timingSafeEqual(a, b);
    },
  };
}