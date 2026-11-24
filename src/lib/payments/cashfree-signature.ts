import crypto from "node:crypto";

/**
 * Cashfree webhook signature verification (pure — no env reads).
 *
 * Cashfree signs `timestamp + rawBody` with the merchant secret key using
 * HMAC-SHA256 and sends the Base64 digest in `x-webhook-signature`, with the
 * Unix-seconds timestamp in `x-webhook-timestamp`. Older integrations used
 * `x-cashfree-*` headers; a hex digest and a dotted `timestamp.body` variant
 * are kept as fallbacks so no historic delivery format is rejected.
 */
export const SIGNATURE_HEADER_SETS = [
  { signature: "x-webhook-signature", timestamp: "x-webhook-timestamp" },
  { signature: "x-cashfree-signature", timestamp: "x-cashfree-timestamp" },
] as const;

/** ±5 minutes, per Cashfree's replay-protection guidance. */
export const TIMESTAMP_TOLERANCE_MS = 5 * 60 * 1000;

export function candidateSignatures(
  secret: string,
  timestamp: string,
  rawBody: string,
): string[] {
  const hmac = (input: string, encoding: "base64" | "hex") =>
    crypto.createHmac("sha256", secret).update(input).digest(encoding);
  return [
    hmac(`${timestamp}${rawBody}`, "base64"), // documented format
    hmac(`${timestamp}.${rawBody}`, "base64"), // dotted variant
    hmac(`${timestamp}${rawBody}`, "hex"), // legacy hex
  ];
}

/** Accepts Unix seconds, Unix milliseconds or an ISO string. */
export function timestampToMs(timestamp: string): number {
  const n = Number(timestamp);
  if (Number.isFinite(n)) return n > 1_000_000_000_000 ? n : n * 1000;
  return new Date(timestamp).getTime();
}

export function timingSafeEqualStrings(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

export type VerifyResult =
  | { ok: true }
  | {
      ok: false;
      reason: "no_secret" | "no_signature" | "stale_timestamp" | "mismatch";
    };

/**
 * Verifies a delivery against every configured secret (webhook secret and
 * client secret — Cashfree accounts differ on which one signs webhooks).
 */
export function verifyWebhookSignature(
  headers: Headers,
  rawBody: string,
  secrets: string[],
  now: number = Date.now(),
): VerifyResult {
  const usable = secrets.filter((s) => s && s.trim().length > 0);
  if (usable.length === 0) return { ok: false, reason: "no_secret" };

  let sawSignature = false;
  let sawFreshTimestamp = false;
  for (const set of SIGNATURE_HEADER_SETS) {
    const signature = headers.get(set.signature);
    const timestamp = headers.get(set.timestamp);
    if (!signature || !timestamp) continue;
    sawSignature = true;

    const eventTime = timestampToMs(timestamp);
    if (
      !Number.isFinite(eventTime) ||
      Math.abs(now - eventTime) > TIMESTAMP_TOLERANCE_MS
    ) {
      continue;
    }
    sawFreshTimestamp = true;

    for (const secret of usable) {
      for (const candidate of candidateSignatures(secret, timestamp, rawBody)) {
        if (timingSafeEqualStrings(signature, candidate)) return { ok: true };
      }
    }
  }
  if (!sawSignature) return { ok: false, reason: "no_signature" };
  if (!sawFreshTimestamp) return { ok: false, reason: "stale_timestamp" };
  return { ok: false, reason: "mismatch" };
}
