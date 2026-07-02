import { describe, it, expect } from "vitest";
import {
  hashOtp,
  otpMatches,
  verificationState,
  OTP_TTL_MS,
  MAX_OTP_ATTEMPTS,
} from "./verification";

const NOW = new Date("2026-06-01T10:00:00Z");
const base = {
  expiresAt: new Date(NOW.getTime() + OTP_TTL_MS),
  consumedAt: null as Date | null,
  attempts: 0,
};

describe("hashOtp / otpMatches", () => {
  it("matches the code it hashed, per salt", () => {
    const hash = hashOtp("123456", "salt-a");
    expect(otpMatches("123456", "salt-a", hash)).toBe(true);
    expect(otpMatches("123456", "salt-b", hash)).toBe(false);
    expect(otpMatches("654321", "salt-a", hash)).toBe(false);
  });

  it("never stores the raw code", () => {
    expect(hashOtp("123456", "s")).not.toContain("123456");
  });
});

describe("verificationState", () => {
  it("is valid within the TTL with attempts remaining", () => {
    expect(verificationState(base, NOW)).toBe("valid");
  });

  it("expires strictly after expiresAt", () => {
    expect(verificationState(base, base.expiresAt)).toBe("valid");
    expect(
      verificationState(base, new Date(base.expiresAt.getTime() + 1)),
    ).toBe("expired");
  });

  it("locks at MAX_OTP_ATTEMPTS failed tries", () => {
    expect(
      verificationState({ ...base, attempts: MAX_OTP_ATTEMPTS - 1 }, NOW),
    ).toBe("valid");
    expect(
      verificationState({ ...base, attempts: MAX_OTP_ATTEMPTS }, NOW),
    ).toBe("locked");
  });

  it("consumed wins over lockout and expiry", () => {
    expect(
      verificationState(
        {
          expiresAt: new Date(NOW.getTime() - 1),
          consumedAt: NOW,
          attempts: MAX_OTP_ATTEMPTS,
        },
        NOW,
      ),
    ).toBe("consumed");
  });
});
