/**
 * Razorpay payment provider adapter.
 *
 * Migrates the existing Razorpay logic from src/lib/razorpay.ts into the
 * provider abstraction layer. All callers should go through payments/index.ts.
 */

import crypto from "node:crypto";
import Razorpay from "razorpay";
import type { ProviderAdapter, CreateOrderInput, CreateOrderResult } from "./types";

const keyId = process.env.RAZORPAY_KEY_ID;
const keySecret = process.env.RAZORPAY_KEY_SECRET;

/** Create the Razorpay adapter instance. */
export function createRazorpayAdapter(): ProviderAdapter {
  return {
    label: "Razorpay",

    checkoutScriptUrl:
      "https://checkout.razorpay.com/v1/checkout.js",

    webhookSignatureHeader: "x-razorpay-signature",

    goLiveHint: "Use rzp_live_ keys and set RAZORPAY_WEBHOOK_SECRET",

    createOrder: async (input: CreateOrderInput): Promise<CreateOrderResult> => {
      if (!keyId || !keySecret) {
        throw new Error("Razorpay is not configured");
      }
      const rzp = new Razorpay({ key_id: keyId, key_secret: keySecret });
      const order = await rzp.orders.create({
        amount: input.amount,
        currency: input.currency ?? "INR",
        receipt: input.receipt,
        payment_capture: true,
        notes: input.notes,
      });
      const amountNum = Number(order.amount);
      return {
        orderId: order.id,
        amount: amountNum,
        currency: order.currency,
        providerKey: "razorpay",
        checkoutData: {
          key: keyId,
          amount: amountNum,
          currency: order.currency,
          name: input.customer?.name ?? "DPDP Academy",
          description: input.receipt,
          order_id: order.id,
        },
      };
    },

    verifyWebhookSignature(rawBody: string, signature: string): boolean {
      if (!keySecret) return false;
      const expected = crypto
        .createHmac("sha256", keySecret)
        .update(rawBody)
        .digest("hex");
      return timingSafeEqual(expected, signature);
    },

    buildCheckoutConfig(
      order: CreateOrderResult,
      options: { name: string; description: string; theme?: { color: string } },
    ): Record<string, unknown> {
      return {
        key: order.checkoutData.key,
        amount: order.amount,
        currency: order.currency,
        name: options.name,
        description: options.description,
        order_id: order.orderId,
        theme: options.theme ?? { color: "#0f172a" },
        handler: undefined, // caller handles success
      };
    },
  };
}

function timingSafeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a, "hex");
  const bb = Buffer.from(b, "hex");
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

/** Legacy exports kept for backward compatibility with existing callers. */
export { keyId as paymentsEnabledCheck, keySecret };
