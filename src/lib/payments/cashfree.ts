/**
 * Cashfree payment adapter — wraps the Cashfree REST API and JS SDK.
 *
 * Cashfree API docs: https://dev.cashfree.com/payment-gateway
 */

import crypto from "node:crypto";
import type {
  CreateOrderInput,
  OrderResult,
  ProviderAdapter,
} from "./types";

export function getCashfreeAdapter(): ProviderAdapter | null {
  const appId = process.env.CASHFREE_APP_ID;
  const secretKey = process.env.CASHFREE_SECRET_KEY;
  if (!appId || !secretKey) return null;

  const isProd = process.env.NODE_ENV === "production";
  const baseUrl = isProd
    ? "https://api.cashfree.com/pg"
    : "https://sandbox.cashfree.com/pg";

  async function cfRequest(
    path: string,
    body: Record<string, unknown>,
  ): Promise<Record<string, unknown>> {
    const url = `${baseUrl}${path}`;
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-client-id": appId,
        "x-client-secret": secretKey,
        "x-api-version": "2025-01-01",
      },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data) {
      throw new Error(
        (data as { message?: string }).message ?? `Cashfree error (${res.status})`,
      );
    }
    return data as Record<string, unknown>;
  }

  return {
    async createOrder(input: CreateOrderInput): Promise<OrderResult> {
      const amountInRupees = input.amount / 100; // convert paise → INR

      const order = await cfRequest("/orders", {
        order_id: input.receipt,
        order_amount: amountInRupees,
        order_currency: "INR",
        customer_details: {
          customer_id: input.customer.id,
          customer_name: input.customer.name,
          customer_email: input.customer.email,
        },
        order_meta: {
          return_url: `${process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"}/billing`,
          notify_url: `${process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"}/api/payments/webhook/cashfree`,
        },
        order_note: input.notes.orderId ?? input.receipt,
      });

      const paymentSessionId =
        (order.payment_session_id as string) ??
        (order.order_token as string) ??
        "";

      if (!paymentSessionId) {
        throw new Error("Cashfree did not return a payment_session_id");
      }

      return {
        orderId: input.receipt,
        amount: input.amount,
        currency: "INR",
        checkoutData: { paymentSessionId },
      };
    },

    verifyWebhookSignature(rawBody, signature) {
      const secretKey = process.env.CASHFREE_SECRET_KEY;
      if (!secretKey) return false;
      const expected = crypto
        .createHmac("sha256", secretKey)
        .update(rawBody)
        .digest("hex");
      const a = Buffer.from(expected, "hex");
      const b = Buffer.from(signature, "hex");
      if (a.length !== b.length) return false;
      return crypto.timingSafeEqual(a, b);
    },
  };
}