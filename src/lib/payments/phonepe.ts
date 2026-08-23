/**
 * PhonePe payment provider adapter.
 *
 * PhonePe PG V2 API integration for order creation and webhook verification.
 * Docs: https://developer.phonepe.com/reference/payment-gateway-api-v2
 *
 * V2 flow: Direct X-VERIFY signature (no OAuth required).
 *
 * Endpoints:
 *   Sandbox: https://api-preprod.phonepe.com/apis/hermes/v2
 *   Production: https://api.phonepe.com/apis/hermes/v2
 */

import crypto from "node:crypto";
import type { ProviderAdapter, CreateOrderInput, CreateOrderResult } from "./types";

const clientId = process.env.PHONEPE_CLIENT_ID;
const clientSecret = process.env.PHONEPE_CLIENT_SECRET;

/** PhonePe sandbox / production base URL */
const PHONEPE_BASE =
  process.env.PHONEPE_BASE_URL ??
  "https://api-preprod.phonepe.com/apis/hermes/v2";

export function createPhonePeAdapter(): ProviderAdapter {
  return {
    label: "PhonePe",

    checkoutScriptUrl: null, // PhonePe uses a redirect-based flow, not an SDK

    webhookSignatureHeader: "X-VERIFY",

    goLiveHint:
      "Switch to production endpoint and use live credentials. Set PHONEPE_WEBHOOK_SECRET.",

    createOrder: async (input: CreateOrderInput): Promise<CreateOrderResult> => {
      if (!clientId || !clientSecret) {
        throw new Error("PhonePe is not configured");
      }

      const amountInRupees = (input.amount / 100).toFixed(2);
      const orderId = input.receipt;

      const payload = {
        merchantId: clientId,
        merchantTransactionId: orderId,
        merchantUserId: input.customer?.id ?? "unknown",
        amount: Math.round(parseFloat(amountInRupees) * 100),
        redirectUrl:
          `${process.env.NEXT_PUBLIC_APP_URL ?? ""}/billing?pp_status=success`,
        redirectMode: "POST",
        callbackUrl:
          `${process.env.NEXT_PUBLIC_APP_URL ?? ""}/api/payments/webhook/phonepe`,
        paymentInstrument: { type: "PAY_PAGE" },
      };

      const base64Payload = Buffer.from(JSON.stringify(payload)).toString("base64");
      const requestBody = JSON.stringify({ request: base64Payload });

      // X-VERIFY = hex(HMAC-SHA256(requestBody, clientSecret)) + "###" + clientSecret
      const xVerify =
        crypto
          .createHmac("sha256", clientSecret)
          .update(requestBody)
          .digest("hex") +
        "###" +
        clientSecret;

      const res = await fetch(`${PHONEPE_BASE}/order/create`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CLIENT-ID": clientId,
          "X-VERIFY": xVerify,
        },
        body: requestBody,
      });

      if (!res.ok) {
        const err = await res.text();
        if (err.includes("Api Mapping Not Found")) {
          throw new Error(
            `PhonePe order creation failed: test merchant not yet activated on PhonePe sandbox. Contact PhonePe support to activate merchant ID ${clientId} for the V2 API.`,
          );
        }
        throw new Error(
          `PhonePe order creation failed: ${res.status} ${err}`,
        );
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
        const xVerify =
          crypto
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
