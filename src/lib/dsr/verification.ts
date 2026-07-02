import { createHash, timingSafeEqual } from "node:crypto";

/**
 * S46-1 — DPR intake identity verification (email OTP). Pure + deterministic
 * (callers pass `now`) so the whole gate is unit-testable. A public-portal
 * request only becomes a DsrRequest after the principal proves control of the
 * submitted email address (§8(2) / UC-RGT-04).
 */

export const OTP_TTL_MS = 15 * 60 * 1000; // 15 minutes
export const MAX_OTP_ATTEMPTS = 5;

/** Salted digest stored instead of the code itself. */
export function hashOtp(otp: string, salt: string): string {
  return createHash("sha256").update(`${salt}:${otp}`).digest("hex");
}

/** Constant-time comparison of a submitted code against the stored digest. */
export function otpMatches(otp: string, salt: string, hash: string): boolean {
  const a = Buffer.from(hashOtp(otp, salt), "hex");
  const b = Buffer.from(hash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

export type VerificationState = "valid" | "expired" | "consumed" | "locked";

/** Classify a pending verification. Consumed wins, then lockout, then expiry. */
export function verificationState(
  v: { expiresAt: Date; consumedAt: Date | null; attempts: number },
  now: Date,
): VerificationState {
  if (v.consumedAt) return "consumed";
  if (v.attempts >= MAX_OTP_ATTEMPTS) return "locked";
  if (now.getTime() > v.expiresAt.getTime()) return "expired";
  return "valid";
}
