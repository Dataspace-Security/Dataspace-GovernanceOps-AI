import { describe, it, expect } from "vitest";
import {
  hashOtp,
  verifyStoredOtp,
  isStoredOtp,
  OTP_TTL_MS,
  OTP_MAX_ATTEMPTS,
} from "./otp";

/**
 * AUTHZ-02 (docs/review/2026-11-22): the invite / email-verification OTPs were
 * 6-digit codes stored in plaintext, valid for 24 h, with no attempt limit —
 * brute-forceable into a full account takeover. These tests pin the
 * hardening: hashed storage, a 10-minute lifetime, and a 5-attempt cap.
 */
describe("OTP hardening (AUTHZ-02)", () => {
  it("stores codes as salted SHA-256 hashes, never plaintext", () => {
    const stored = hashOtp("123456");
    expect(stored).not.toContain("123456");
    expect(isStoredOtp(stored)).toBe(true);
    // Two hashes of the same code differ (random per-code salt).
    expect(hashOtp("123456")).not.toBe(stored);
  });

  it("verifies a hash only for the code that produced it", () => {
    const stored = hashOtp("654321");
    expect(verifyStoredOtp(stored, "654321")).toBe(true);
    expect(verifyStoredOtp(stored, "123456")).toBe(false);
  });

  it("rejects un-hashed legacy values without throwing", () => {
    // A plaintext token row that predates the hardening must not "verify".
    expect(isStoredOtp("123456")).toBe(false);
    expect(verifyStoredOtp("123456", "123456")).toBe(false);
    // 256-bit invite link tokens (hex, no marker) must not be treated as OTPs.
    expect(isStoredOtp("a".repeat(64))).toBe(false);
  });

  it("caps the code lifetime at 10 minutes (not 24 h)", () => {
    expect(OTP_TTL_MS).toBe(10 * 60 * 1000);
  });

  it("caps brute-force attempts at 5", () => {
    expect(OTP_MAX_ATTEMPTS).toBe(5);
  });
});
