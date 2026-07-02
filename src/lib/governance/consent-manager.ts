import { createHmac, timingSafeEqual } from "crypto";

/**
 * Consent Manager integration (DPDP §6; CM). Pure + testable: verify the HMAC
 * signature on an incoming webhook (fail-closed) and normalise the action. The
 * webhook route stays fail-closed — a missing secret, missing signature, or
 * mismatch all return false and the event is recorded as unverified.
 */

/** Lowercased hex HMAC-SHA256 of `body` with `secret`. */
export function signPayload(body: string, secret: string): string {
  return createHmac("sha256", secret).update(body, "utf8").digest("hex");
}

/**
 * Verify a webhook signature. Returns false (fail-closed) when the secret or
 * signature is missing/malformed, and uses a constant-time comparison.
 */
export function verifySignature(
  body: string,
  signature: string | null | undefined,
  secret: string | null | undefined,
): boolean {
  if (!secret || !signature) return false;
  const sig = signature.trim().replace(/^sha256=/i, "");
  if (!/^[0-9a-f]+$/i.test(sig)) return false;
  const expected = signPayload(body, secret);
  // Constant-time compare; lengths must match for timingSafeEqual.
  const a = Buffer.from(sig.toLowerCase(), "hex");
  const b = Buffer.from(expected, "hex");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export type ConsentManagerAction = "withdraw" | "grant" | "other";

/** Map an arbitrary action string to the ledger's canonical set. */
export function normalizeAction(action: unknown): ConsentManagerAction {
  const a = String(action ?? "")
    .trim()
    .toLowerCase();
  if (a === "withdraw" || a === "withdrawn" || a === "revoke")
    return "withdraw";
  if (a === "grant" || a === "granted" || a === "consent") return "grant";
  return "other";
}
