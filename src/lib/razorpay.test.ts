import { describe, it, expect } from "vitest";
import crypto from "node:crypto";
import { verifyPaymentSignature, verifyWebhookSignature } from "./razorpay";

// Secrets are injected via vitest.config.ts `test.env`.
const KEY_SECRET = "test_secret";
const WEBHOOK_SECRET = "test_webhook_secret";

function sign(payload: string, secret: string) {
  return crypto.createHmac("sha256", secret).update(payload).digest("hex");
}

describe("verifyPaymentSignature (checkout callback)", () => {
  const orderId = "order_ABC123";
  const paymentId = "pay_XYZ789";

  it("accepts a correctly-signed payment", () => {
    const sig = sign(`${orderId}|${paymentId}`, KEY_SECRET);
    expect(verifyPaymentSignature(orderId, paymentId, sig)).toBe(true);
  });

  it("rejects a tampered signature", () => {
    expect(verifyPaymentSignature(orderId, paymentId, "deadbeef")).toBe(false);
  });

  it("rejects a signature for a different order", () => {
    const sig = sign(`order_OTHER|${paymentId}`, KEY_SECRET);
    expect(verifyPaymentSignature(orderId, paymentId, sig)).toBe(false);
  });
});

describe("verifyWebhookSignature", () => {
  const body = JSON.stringify({ event: "payment.captured" });

  it("accepts a correctly-signed webhook body", () => {
    const sig = sign(body, WEBHOOK_SECRET);
    expect(verifyWebhookSignature(body, sig)).toBe(true);
  });

  it("rejects a body signed with the wrong secret", () => {
    const sig = sign(body, "wrong_secret");
    expect(verifyWebhookSignature(body, sig)).toBe(false);
  });

  it("rejects a modified body", () => {
    const sig = sign(body, WEBHOOK_SECRET);
    expect(verifyWebhookSignature(body + " ", sig)).toBe(false);
  });
});
