import { describe, it, expect } from "vitest";
import {
  franchiseTrustScore,
  franchiseBand,
  attestationFreshness,
} from "./trust-score";

describe("franchiseTrustScore", () => {
  it("scores a fully-compliant franchise near 100", () => {
    const s = franchiseTrustScore({
      dpa: "active",
      attestation: "fresh",
      evidenceCoverage: 100,
      openIssues: 0,
    });
    expect(s).toBe(100);
  });

  it("scores a no-DPA, missing-attestation franchise in the low band", () => {
    const s = franchiseTrustScore({
      dpa: "missing",
      attestation: "missing",
      evidenceCoverage: 0,
      openIssues: 1,
    });
    expect(s).toBeLessThan(50);
    expect(franchiseBand(s)).toBe("low");
  });

  it("weights DPA most heavily", () => {
    const withDpa = franchiseTrustScore({
      dpa: "active",
      attestation: "missing",
      evidenceCoverage: 0,
      openIssues: 0,
    });
    const withAttestation = franchiseTrustScore({
      dpa: "missing",
      attestation: "fresh",
      evidenceCoverage: 0,
      openIssues: 0,
    });
    expect(withDpa).toBeGreaterThan(withAttestation);
  });

  it("ranks expiring above expired above missing for DPA", () => {
    const base = {
      attestation: "fresh" as const,
      evidenceCoverage: 100,
      openIssues: 0,
    };
    const active = franchiseTrustScore({ ...base, dpa: "active" });
    const expiring = franchiseTrustScore({ ...base, dpa: "expiring_soon" });
    const expired = franchiseTrustScore({ ...base, dpa: "expired" });
    const missing = franchiseTrustScore({ ...base, dpa: "missing" });
    expect(active).toBeGreaterThan(expiring);
    expect(expiring).toBeGreaterThan(expired);
    expect(expired).toBeGreaterThan(missing);
  });

  it("penalises each open issue", () => {
    const base = {
      dpa: "active" as const,
      attestation: "fresh" as const,
      evidenceCoverage: 100,
    };
    expect(franchiseTrustScore({ ...base, openIssues: 0 })).toBeGreaterThan(
      franchiseTrustScore({ ...base, openIssues: 2 }),
    );
  });

  it("clamps evidenceCoverage to 0..100", () => {
    const over = franchiseTrustScore({
      dpa: "active",
      attestation: "fresh",
      evidenceCoverage: 999,
      openIssues: 0,
    });
    expect(over).toBeLessThanOrEqual(100);
  });
});

describe("franchiseBand", () => {
  it("maps score tiers", () => {
    expect(franchiseBand(91)).toBe("high");
    expect(franchiseBand(80)).toBe("high");
    expect(franchiseBand(79)).toBe("med");
    expect(franchiseBand(50)).toBe("med");
    expect(franchiseBand(42)).toBe("low");
  });
});

describe("attestationFreshness", () => {
  const now = new Date("2026-06-14T00:00:00Z");

  it("is missing when none or never submitted", () => {
    expect(attestationFreshness(null, now)).toBe("missing");
    expect(
      attestationFreshness(
        { status: "pending", submittedAt: null, dueAt: null },
        now,
      ),
    ).toBe("missing");
  });

  it("is fresh when recently submitted and not past due", () => {
    expect(
      attestationFreshness(
        {
          status: "approved",
          submittedAt: new Date("2026-05-01T00:00:00Z"),
          dueAt: new Date("2027-05-01T00:00:00Z"),
        },
        now,
      ),
    ).toBe("fresh");
  });

  it("is stale when rejected, past due, or older than the window", () => {
    expect(
      attestationFreshness(
        {
          status: "rejected",
          submittedAt: new Date("2026-05-01"),
          dueAt: null,
        },
        now,
      ),
    ).toBe("stale");
    expect(
      attestationFreshness(
        {
          status: "submitted",
          submittedAt: new Date("2026-01-01"),
          dueAt: new Date("2026-06-01T00:00:00Z"),
        },
        now,
      ),
    ).toBe("stale");
    expect(
      attestationFreshness(
        {
          status: "approved",
          submittedAt: new Date("2024-01-01"),
          dueAt: null,
        },
        now,
      ),
    ).toBe("stale");
  });
});
