import { describe, it, expect } from "vitest";
import {
  ageInYears,
  isMinor,
  verificationStrength,
  childrenReadiness,
  guardianConsentTally,
} from "./children";

const now = new Date("2026-06-23T00:00:00.000Z");

describe("ageInYears / isMinor", () => {
  it("computes whole-year age accounting for month/day", () => {
    expect(ageInYears(new Date("2008-06-23"), now)).toBe(18);
    expect(ageInYears(new Date("2008-06-24"), now)).toBe(17); // birthday not yet reached
    expect(ageInYears(new Date("2010-01-01"), now)).toBe(16);
  });

  it("treats a future DOB as age 0", () => {
    expect(ageInYears(new Date("2030-01-01"), now)).toBe(0);
  });

  it("isMinor uses an 18-year threshold (exactly 18 is not a minor)", () => {
    expect(isMinor(new Date("2008-06-23"), now)).toBe(false);
    expect(isMinor(new Date("2009-01-01"), now)).toBe(true);
  });
});

describe("verificationStrength", () => {
  it("treats ID/DigiLocker/payment as strong, self-declared/other as basic", () => {
    expect(verificationStrength("id_document")).toBe("strong");
    expect(verificationStrength("digital_locker")).toBe("strong");
    expect(verificationStrength("payment_card")).toBe("strong");
    expect(verificationStrength("self_declared")).toBe("basic");
    expect(verificationStrength("other")).toBe("basic");
  });
});

describe("childrenReadiness", () => {
  const full = {
    trackingRestricted: true,
    targetedAdsRestricted: true,
    detrimentAssessed: true,
    publicEnabled: true,
  };

  it("is configured when all attestations + a consent flow are present", () => {
    const r = childrenReadiness(full, 0);
    expect(r.configured).toBe(true);
    expect(r.missing).toEqual([]);
  });

  it("a verified consent satisfies the consent flow even without the public gate", () => {
    const r = childrenReadiness({ ...full, publicEnabled: false }, 2);
    expect(r.consentFlowReady).toBe(true);
    expect(r.configured).toBe(true);
  });

  it("lists every missing §9 obligation when nothing is set", () => {
    const r = childrenReadiness(null, 0);
    expect(r.configured).toBe(false);
    expect(r.missing).toHaveLength(4);
  });

  it("flags only the unmet obligation", () => {
    const r = childrenReadiness({ ...full, trackingRestricted: false }, 0);
    expect(r.configured).toBe(false);
    expect(r.missing).toEqual([
      "Restrict behavioural tracking of children (Sec.9(3))",
    ]);
  });
});

describe("guardianConsentTally", () => {
  it("tallies by status with a total", () => {
    expect(
      guardianConsentTally([
        { status: "verified" },
        { status: "verified" },
        { status: "pending" },
        { status: "withdrawn" },
      ]),
    ).toEqual({ pending: 1, verified: 2, withdrawn: 1, total: 4 });
  });
});
