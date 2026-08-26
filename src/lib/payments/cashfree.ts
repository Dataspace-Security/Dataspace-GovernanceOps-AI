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
      const returnUrl = `${process.env.NEXT_PUBLIC_APP_URL ?? ""}/billing?cf_status=success&order_id=${orderId}`;
      const notifyUrl = resolveCashfreeWebhookUrl();

      // Use the standard Orders API (enabled by default for all accounts).
      // Docs: https://docs.cashfree.com/reference/pgcreateorder
      let res: Response;
      try {
        res = await fetch(`${CASHFREE_BASE}/pg/orders`, {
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
          signal: AbortSignal.timeout(10_000),
        });
      } catch (fetchErr: unknown) {
        const errMessage =
          fetchErr instanceof Error ? fetchErr.message : String(fetchErr);
        const isAbort =
          fetchErr instanceof Error &&
          (fetchErr.name === "AbortError" || fetchErr.name === "TimeoutError");
        throw new Error(
          isAbort
            ? `Cashfree order creation timed out after 10s: ${errMessage}`
            : `Cashfree order creation network error: ${errMessage}`,
        );
      }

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
        paymentSessionId: order.checkoutData.paymentSessionId,
        orderToken: order.orderId,
      };
    },
  };
}

export type CashfreeOrderSnapshot = {
  orderId: string;
  cfOrderId: string | null;
  orderStatus: string;
  orderAmount: number;
  customerId: string | null;
  paymentId: string | null;
};

/** Fetch an order from Cashfree (used after return-URL to activate without webhook). */
export async function fetchCashfreeOrder(
  orderId: string,
): Promise<CashfreeOrderSnapshot> {
  if (!appId || !secretKey) {
    throw new Error("Cashfree is not configured");
  }

  const res = await fetch(
    `${CASHFREE_BASE}/pg/orders/${encodeURIComponent(orderId)}`,
    {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        "x-api-version": "2023-08-01",
        ...cashfreeAuthHeaders(),
      },
      signal: AbortSignal.timeout(10_000),
    },
  );

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Cashfree order fetch failed: ${res.status} ${err}`);
  }

  const data = (await res.json()) as {
    order_id?: string;
    cf_order_id?: string | number;
    order_status?: string;
    order_amount?: number;
    customer_details?: { customer_id?: string };
  };

  let paymentId: string | null = null;
  try {
    const payRes = await fetch(
      `${CASHFREE_BASE}/pg/orders/${encodeURIComponent(orderId)}/payments`,
      {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          "x-api-version": "2023-08-01",
          ...cashfreeAuthHeaders(),
        },
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (payRes.ok) {
      const payments = (await payRes.json()) as Array<{
        cf_payment_id?: string | number;
        payment_status?: string;
      }>;
      const success = payments.find((p) =>
        ["SUCCESS", "SUCCESSFUL", "PAID"].includes(
          (p.payment_status ?? "").toUpperCase(),
        ),
      );
      if (success?.cf_payment_id != null) {
        paymentId = String(success.cf_payment_id);
      }
    }
  } catch {
    // Payments list is best-effort; order_status is enough to activate.
  }

  return {
    orderId: data.order_id ?? orderId,
    cfOrderId: data.cf_order_id != null ? String(data.cf_order_id) : null,
    orderStatus: (data.order_status ?? "").toUpperCase(),
    orderAmount: Number(data.order_amount ?? 0),
    customerId: data.customer_details?.customer_id ?? null,
    paymentId,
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
    appId?.startsWith("TEST") ||
    secretKey?.startsWith("cfsk_ma_test_") ||
    secretKey?.startsWith("cfsk_test_");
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
