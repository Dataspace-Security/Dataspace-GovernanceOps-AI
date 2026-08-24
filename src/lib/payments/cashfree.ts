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
import type { ProviderAdapter, CreateOrderInput, CreateOrderResult } from "./types";
import { normalizeCustomerPhone } from "./customer-phone";

const appId = process.env.CASHFREE_APP_ID;
const secretKey = process.env.CASHFREE_SECRET_KEY;

const CASHFREE_BASE =
  process.env.CASHFREE_BASE_URL ??
  (appId?.startsWith("TEST") || secretKey?.startsWith("cfsk_ma_test_")
    ? "https://sandbox.cashfree.com"
    : "https://api.cashfree.com");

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

    checkoutScriptUrl: null, // Uses redirect to hosted checkout page

    webhookSignatureHeader: "x-cashfree-signature",

    goLiveHint:
      "Use production CASHFREE_APP_ID/CASHFREE_SECRET_KEY and set CASHFREE_WEBHOOK_SECRET",

    createOrder: async (input: CreateOrderInput): Promise<CreateOrderResult> => {
      if (!appId || !secretKey) {
        throw new Error("Cashfree is not configured");
      }

      const amountInRupees = (input.amount / 100).toFixed(2);
      const customerPhone =
        normalizeCustomerPhone(input.customer?.phone) ??
        normalizeCustomerPhone(process.env.CASHFREE_DEFAULT_CUSTOMER_PHONE);
      if (!customerPhone) {
        throw new Error(
          "Customer phone is required for Cashfree checkout. Add a phone to your organisation contact or set CASHFREE_DEFAULT_CUSTOMER_PHONE in sandbox.",
        );
      }

      // Use the Payment Links API because the Cashfree SDK CDN (sdk.cashfree.com)
      // is currently unavailable. The link URL is a hosted checkout that opens
      // directly in the browser with no SDK required.
      const res = await fetch(`${CASHFREE_BASE}/pg/links`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-version": "2022-09-01",
          ...cashfreeAuthHeaders(),
        },
        body: JSON.stringify({
          link_id: input.receipt,
          link_amount: parseFloat(amountInRupees),
          link_currency: input.currency ?? "INR",
          link_purpose: input.receipt,
          customer_details: {
            customer_id: input.customer?.id ?? "unknown",
            customer_name: input.customer?.name ?? "Customer",
            customer_email: input.customer?.email ?? "",
            customer_phone: customerPhone,
          },
          link_meta: {
            return_url: `${process.env.NEXT_PUBLIC_APP_URL ?? ""}/billing?cf_status=success`,
            notify_url: `${process.env.NEXT_PUBLIC_APP_URL ?? ""}/api/payments/webhook/cashfree`,
            payment_methods: "cc,dc,upi,nb,app",
          },
          link_expiry_time: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        }),
      });

      if (!res.ok) {
        const err = await res.text();
        throw new Error(`Cashfree link creation failed: ${res.status} ${err}`);
      }

      const data = (await res.json()) as {
        link_id: string;
        link_amount: number;
        link_currency: string;
        link_url: string;
        link_status: string;
      };

      if (data.link_status !== "ACTIVE") {
        throw new Error(
          `Cashfree link is not active: ${data.link_status}`,
        );
      }

      return {
        orderId: data.link_id,
        amount: Math.round(data.link_amount * 100),
        currency: data.link_currency,
        providerKey: "cashfree",
        checkoutData: {
          linkUrl: data.link_url,
          paymentSessionId: data.link_id,
          orderToken: data.link_id,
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
