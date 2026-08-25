/**
 * Cashfree payment provider adapter.
 *
 * Cashfree PG API v2022-09-01 integration for order creation and webhook verification.
 * Docs: https://docs.cashfree.com/reference
 *
 * Endpoints:
 *   Sandbox: https://sandbox.cashfree.com/pg
 *   Production: https://api.cashfree.com/pg
 *
 * Auth: X-Client-Id / X-Client-Secret headers (not Basic Auth).
 */

import crypto from "node:crypto";
import type {
  ProviderAdapter,
  CreateOrderInput,
  CreateOrderResult,
} from "./types";
import { normalizeCustomerPhone } from "./customer-phone";

const appId = process.env.CASHFREE_APP_ID;
const secretKey = process.env.CASHFREE_SECRET_KEY;
const CASHFREE_BASE = resolveCashfreeBaseUrl();
const DEFAULT_WEBHOOK_URL =
  "https://governanceops.dataspacesecurity.com/api/payments/webhook/cashfree";

function cashfreeAuthHeaders(): Record<string, string> {
  if (!appId || !secretKey) return {};
  return {
    "X-Client-Id": appId,
    "X-Client-Secret": secretKey,
  };
}

export function createCashfreeAdapter(): ProviderAdapter {
  return {
    label: "Cashfree",

    checkoutScriptUrl: "https://sdk.cashfree.com/js/v3/cashfree.js",

    webhookSignatureHeader: "x-webhook-signature",

    goLiveHint: "Use production CASHFREE_APP_ID and CASHFREE_SECRET_KEY",

    createOrder: async (
      input: CreateOrderInput,
    ): Promise<CreateOrderResult> => {
      if (!appId || !secretKey) {
        throw new Error("Cashfree is not configured");
      }

      const amountInRupees = (input.amount / 100).toFixed(2);
      const customerPhone = normalizeCustomerPhone(input.customer?.phone);
      if (!customerPhone) {
        throw new Error(
          "Customer phone is required for Cashfree checkout. Add a phone to your organisation billing contact.",
        );
      }

      const orderId = input.receipt;
      const returnUrl = `${process.env.NEXT_PUBLIC_APP_URL ?? ""}/billing?cf_status=success&order_id={order_id}`;
      const notifyUrl = resolveCashfreeWebhookUrl();

      // Use the standard Orders API (enabled by default for all accounts).
      // Docs: https://docs.cashfree.com/reference/pgcreateorder
      const res = await fetch(`${CASHFREE_BASE}/pg/orders`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-version": "2023-08-01",
          ...cashfreeAuthHeaders(),
        },
        body: JSON.stringify({
          order_id: orderId,
          order_amount: parseFloat(amountInRupees),
          order_currency: input.currency ?? "INR",
          order_note: input.receipt,
          customer_details: {
            customer_id: input.customer?.id ?? "unknown",
            customer_name: input.customer?.name ?? "Customer",
            customer_email: input.customer?.email ?? "",
            customer_phone: customerPhone,
          },
          order_meta: {
            return_url: returnUrl,
            notify_url: notifyUrl,
            payment_methods: "cc,dc,upi,nb,app",
          },
          order_expiry_time: new Date(
            Date.now() + 24 * 60 * 60 * 1000,
          ).toISOString(),
        }),
      });

      if (!res.ok) {
        const err = await res.text();
        throw new Error(`Cashfree order creation failed: ${res.status} ${err}`);
      }

      const data = (await res.json()) as {
        cf_order_id: string;
        order_id: string;
        order_amount: number;
        order_currency: string;
        order_status: string;
        payment_session_id: string;
      };

      // Build the hosted checkout URL using the payment_session_id.
      // Sandbox: https://sandbox.cashfree.com/pg/orders/sessions/{session_id}
      // Prod: https://api.cashfree.com/pg/orders/sessions/{session_id} (or via JS SDK)
      const checkoutUrl = `${CASHFREE_BASE}/pg/orders/sessions/${data.payment_session_id}`;

      return {
        orderId: data.order_id,
        amount: Math.round(data.order_amount * 100),
        currency: data.order_currency,
        providerKey: "cashfree",
        checkoutData: {
          linkUrl: checkoutUrl,
          paymentSessionId: data.payment_session_id,
          orderToken: data.order_id,
        },
      };
    },

    verifyWebhookSignature(rawBody: string, signature: string): boolean {
      const secret = process.env.CASHFREE_SECRET_KEY;
      if (!secret) return false;
      try {
        const payload = JSON.parse(rawBody);
        const timestamp = payload.timestamp ?? "";
        const data = `${timestamp}.${rawBody}`;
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
      _options: {
        name: string;
        description: string;
        theme?: { color: string };
      },
    ): Record<string, unknown> {
      return {
        linkUrl: order.checkoutData.linkUrl,
        paymentSessionId: order.checkoutData.paymentSessionId,
        orderToken: order.orderId,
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

function nonEmptyEnv(key: string): string | undefined {
  const value = process.env[key];
  return value && value.trim() ? value.trim() : undefined;
}

function resolveCashfreeBaseUrl(): string {
  const explicit = nonEmptyEnv("CASHFREE_BASE_URL");
  if (explicit) {
    const normalized = explicit.replace(/\/+$/, "");
    return normalized.endsWith("/pg") ? normalized.slice(0, -3) : normalized;
  }

  const isSandbox =
    appId?.startsWith("TEST") || secretKey?.startsWith("cfsk_ma_test_");
  return isSandbox
    ? "https://sandbox.cashfree.com"
    : "https://api.cashfree.com";
}

function resolveCashfreeWebhookUrl(): string {
  const explicit = nonEmptyEnv("CASHFREE_WEBHOOK_URL");
  if (explicit) return explicit;

  const appUrl = nonEmptyEnv("NEXT_PUBLIC_APP_URL");
  if (appUrl) {
    return `${appUrl.replace(/\/+$/, "")}/api/payments/webhook/cashfree`;
  }

  return DEFAULT_WEBHOOK_URL;
}
