import { describe, it, expect } from "vitest";
import crypto from "node:crypto";
import {
  verifyWebhookSignature,
  candidateSignatures,
} from "./cashfree-signature";

const SECRET = "cfsk_ma_test_secret";
const BODY = JSON.stringify({
  type: "SUBSCRIPTION_PAYMENT_SUCCESS",
  data: { x: 1 },
});
const NOW = 1_790_000_000_000;
const TS = String(Math.floor(NOW / 1000));

function officialSig(secret: string, ts: string, body: string) {
  return crypto
    .createHmac("sha256", secret)
    .update(`${ts}${body}`)
    .digest("base64");
}

function headers(h: Record<string, string>) {
  return new Headers(h);
}

describe("verifyWebhookSignature", () => {
  it("accepts Cashfree's documented format: base64(HMAC(timestamp + body))", () => {
    const res = verifyWebhookSignature(
      headers({
        "x-webhook-signature": officialSig(SECRET, TS, BODY),
        "x-webhook-timestamp": TS,
      }),
      BODY,
      [SECRET],
      NOW,
    );
    expect(res).toEqual({ ok: true });
  });

  it("accepts the legacy x-cashfree-* headers and hex digest", () => {
    const hex = crypto
      .createHmac("sha256", SECRET)
      .update(`${TS}${BODY}`)
      .digest("hex");
    const res = verifyWebhookSignature(
      headers({ "x-cashfree-signature": hex, "x-cashfree-timestamp": TS }),
      BODY,
      [SECRET],
      NOW,
    );
    expect(res.ok).toBe(true);
  });

  it("tries every configured secret (webhook secret, then client secret)", () => {
    const res = verifyWebhookSignature(
      headers({
        "x-webhook-signature": officialSig(SECRET, TS, BODY),
        "x-webhook-timestamp": TS,
      }),
      BODY,
      ["", "other-secret", SECRET],
      NOW,
    );
    expect(res.ok).toBe(true);
  });

  it("rejects a tampered body", () => {
    const res = verifyWebhookSignature(
      headers({
        "x-webhook-signature": officialSig(SECRET, TS, BODY),
        "x-webhook-timestamp": TS,
      }),
      BODY + " ",
      [SECRET],
      NOW,
    );
    expect(res).toEqual({ ok: false, reason: "mismatch" });
  });

  it("rejects replayed deliveries older than five minutes", () => {
    const old = String(Math.floor(NOW / 1000) - 6 * 60);
    const res = verifyWebhookSignature(
      headers({
        "x-webhook-signature": officialSig(SECRET, old, BODY),
        "x-webhook-timestamp": old,
      }),
      BODY,
      [SECRET],
      NOW,
    );
    expect(res).toEqual({ ok: false, reason: "stale_timestamp" });
  });

  it("fails closed without a secret or without headers", () => {
    expect(verifyWebhookSignature(headers({}), BODY, [""], NOW)).toEqual({
      ok: false,
      reason: "no_secret",
    });
    expect(verifyWebhookSignature(headers({}), BODY, [SECRET], NOW)).toEqual({
      ok: false,
      reason: "no_signature",
    });
  });

  it("does not accept the dotted variant as the primary (documented first)", () => {
    const [primary] = candidateSignatures(SECRET, TS, BODY);
    expect(primary).toBe(officialSig(SECRET, TS, BODY));
  });
});
