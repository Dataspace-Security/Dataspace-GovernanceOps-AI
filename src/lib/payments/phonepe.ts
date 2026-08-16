/**
 * PhonePe payment provider adapter.
 *
 * PhonePe PG V2 API integration for order creation and webhook verification.
 * Docs: https://developer.phonepe.com/v1/docs/razorpay-order-flow
 */

import crypto from "node:crypto";
import type { ProviderAdapter, CreateOrderInput, CreateOrderResult } from "./types";

const clientId = process.env.PHONEPE_CLIENT_ID;
const clientSecret = process.env.PHONEPE_CLIENT_SECRET;

/** PhonePe sandbox / production base URL */
const PHONEPE_BASE =
  process.env.PHONEPE_BASE_URL ?? "https://api-preprod.phonepe.com/apis/hermes";

/** Cache the access token to avoid requesting it on every order. */
let cachedToken: { token: string; expiresAt: number } | null = null;

async function getAccessToken(): Promise<string> {
  if (
    cachedToken &&
    cachedToken.expiresAt > Date.now() + 60_000 // 60s buffer
  ) {
    return cachedToken.token;
  }

  if (!clientId || !clientSecret) {
    throw new Error("PhonePe is not configured");
  }

  const res = await fetch(
    `${PHONEPE_BASE}/v1/oauth/token`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        client_version: "1",
        grant_type: "client_credentials",
      }),
    },
  );

  if (!res.ok) {
    throw new Error(`PhonePe token request failed: ${res.status}`);
  }

  const data = (await res.json()) as {
    access_token: string;
    expires_in: number;
  };

  cachedToken = {
    token: data.access_token,
    expiresAt: Date.now() + data.expires_in * 1000,
  };
  return cachedToken.token;
}

export function createPhonePeAdapter(): ProviderAdapter {
  return {
    label: "PhonePe",

    checkoutScriptUrl: null, // PhonePe uses a redirect-based flow, not an SDK

    webhookSignatureHeader: "X-VERIFY",

    goLiveHint:
      "Switch to production endpoint and use live credentials. Set PHONEPE_WEBHOOK_SECRET.",

    createOrder: async (input: CreateOrderInput): Promise<CreateOrderResult> => {
      const token = await getAccessToken();

      const amountInRupees = (input.amount / 100).toFixed(2);
      const orderId = input.receipt;

      const payload = {
        merchantId: clientId,
        merchantTransactionId: orderId,
        merchantUserId: input.customer?.id ?? "unknown",
        amount: Math.round(parseFloat(amountInRupees) * 100),
        redirectUrl: `${process.env.NEXT_PUBLIC_APP_URL ?? ""}/billing?pp_status=success`,
        redirectMode: "POST",
        callbackUrl: `${process.env.NEXT_PUBLIC_APP_URL ?? ""}/api/payments/webhook/phonepe`,
        paymentInstrument: { type: "PAY_PAGE" },
      };

      const base64Payload = Buffer.from(JSON.stringify(payload)).toString("base64");
      const xVerify = crypto
        .createHmac("sha256", process.env.PHONEPE_CLIENT_SECRET ?? "")
        .update(base64Payload)
        .digest("hex") + "###" + (process.env.PHONEPE_WEBHOOK_SECRET ?? "1");

      const res = await fetch(
        `${PHONEPE_BASE}/v1/order/create`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `O-Bearer ${token}`,
            "X-VERIFY": xVerify,
          },
          body: JSON.stringify({
            request: base64Payload,
          }),
        },
      );

      if (!res.ok) {
        const err = await res.text();
        throw new Error(`PhonePe order creation failed: ${res.status} ${err}`);
      }

      const data = (await res.json()) as {
        status: string;
        code: string;
        data: {
          merchantId: string;
          merchantTransactionId: string;
          transactionId: string;
          amount: number;
          state: string;
          redirectUrl: string;
        };
      };

      if (data.status !== "COMPLETED") {
        throw new Error(
          `PhonePe order creation error: ${data.code} — ${data.status}`,
        );
      }

      return {
        orderId: data.data.merchantTransactionId,
        amount: data.data.amount,
        currency: "INR",
        providerKey: "phonepe",
        checkoutData: {
          redirectUrl: data.data.redirectUrl,
          transactionId: data.data.transactionId,
        },
      };
    },

    verifyWebhookSignature(rawBody: string, signature: string): boolean {
      const secret = process.env.PHONEPE_WEBHOOK_SECRET;
      if (!secret) return false;
      try {
        const payload = JSON.parse(rawBody);
        const responseStr = JSON.stringify(payload.response);
        const xVerify = crypto
          .createHmac("sha256", secret)
          .update(responseStr)
          .digest("hex") + "###" + secret;
        return timingSafeEqual(xVerify, signature);
      } catch {
        return false;
      }
    },

    buildCheckoutConfig(
      order: CreateOrderResult,
      _options: { name: string; description: string; theme?: { color: string } },
    ): Record<string, unknown> {
      return {
        redirectUrl: order.checkoutData.redirectUrl,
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
