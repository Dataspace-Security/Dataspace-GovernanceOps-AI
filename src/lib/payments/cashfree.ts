/**
 * Cashfree payment provider adapter.
 *
 * Cashfree PG API v2 integration for order creation and webhook verification.
 * Docs: https://docs.cashfree.com/reference
 */

import crypto from "node:crypto";
import type { ProviderAdapter, CreateOrderInput, CreateOrderResult } from "./types";

const appId = process.env.CASHFREE_APP_ID;
const secretKey = process.env.CASHFREE_SECRET_KEY;

function cashfreeAuthHeader(): string {
  if (!appId || !secretKey) return "";
  return Buffer.from(`${appId}:${secretKey}`).toString("base64");
}

export function createCashfreeAdapter(): ProviderAdapter {
  return {
    label: "Cashfree",

    checkoutScriptUrl: "https://sdk.cashfree.com/js/v1/cashfree.js",

    webhookSignatureHeader: "x-cashfree-signature",

    goLiveHint:
      "Use production CASHFREE_APP_ID/CASHFREE_SECRET_KEY and set CASHFREE_WEBHOOK_SECRET",

    createOrder: async (input: CreateOrderInput): Promise<CreateOrderResult> => {
      if (!appId || !secretKey) {
        throw new Error("Cashfree is not configured");
      }

      const amountInRupees = (input.amount / 100).toFixed(2);

      const res = await fetch(
        "https://api.cashfree.com/pg/v2/orders",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-api-version": "2022-09-01",
            Authorization: `Basic ${cashfreeAuthHeader()}`,
          },
          body: JSON.stringify({
            order_id: input.receipt,
            order_amount: parseFloat(amountInRupees),
            order_currency: input.currency ?? "INR",
            customer_details: {
              customer_id: input.customer?.id ?? "unknown",
              customer_name: input.customer?.name ?? "Customer",
              customer_email: input.customer?.email ?? "",
              customer_phone: input.customer?.phone ?? "",
            },
            order_meta: {
              return_url: `${process.env.NEXT_PUBLIC_APP_URL ?? ""}/billing?cf_status=success`,
              notify_url: `${process.env.NEXT_PUBLIC_APP_URL ?? ""}/api/payments/webhook/cashfree`,
              payment_methods: "upi,card,netbanking,wallet,app",
            },
            order_note: input.receipt,
          }),
        },
      );

      if (!res.ok) {
        const err = await res.text();
        throw new Error(`Cashfree order creation failed: ${res.status} ${err}`);
      }

      const data = (await res.json()) as {
        order_id: string;
        order_amount: number;
        order_currency: string;
        payment_session_id: string;
      };

      return {
        orderId: data.order_id,
        amount: Math.round(data.order_amount * 100),
        currency: data.order_currency,
        providerKey: "cashfree",
        checkoutData: {
          paymentSessionId: data.payment_session_id,
          orderToken: data.order_id,
        },
      };
    },

    verifyWebhookSignature(rawBody: string, signature: string): boolean {
      const secret = process.env.CASHFREE_WEBHOOK_SECRET;
      if (!secret) return false;
      try {
        const payload = JSON.parse(rawBody);
        const timestamp = payload.timestamp ?? "";
        const data = `${timestamp}${payload.data ?? rawBody}`;
        const expected = crypto
          .createHmac("sha256", secret)
          .update(data)
          .digest("base64");
        return timingSafeEqual(expected, signature);
      } catch {
        return false;
      }
    },

    buildCheckoutConfig(
      order: CreateOrderResult,
      _options: { name: string; description: string; theme?: { color: string } },
    ): Record<string, unknown> {
      return {
        orderToken: order.orderId,
        paymentSessionId: order.checkoutData.paymentSessionId,
      };
    },
  };
}

function timingSafeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}
