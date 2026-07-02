import { describe, it, expect } from "vitest";
import { dpaStatus, dpaNeedsAttention, FLOW_DOWN_OBLIGATIONS } from "./dpa";

const now = new Date("2026-06-01T00:00:00Z");

describe("dpaStatus", () => {
  it("is missing when not yet signed", () => {
    expect(dpaStatus("none", null, now)).toBe("missing");
    expect(dpaStatus("drafting", null, now)).toBe("missing");
    expect(dpaStatus("sent", null, now)).toBe("missing");
  });

  it("is expired when status is expired or the date has passed", () => {
    expect(dpaStatus("expired", null, now)).toBe("expired");
    expect(dpaStatus("signed", new Date("2026-05-01"), now)).toBe("expired");
  });

  it("is active when signed with no expiry or a far expiry", () => {
    expect(dpaStatus("signed", null, now)).toBe("active");
    expect(dpaStatus("signed", new Date("2026-12-01"), now)).toBe("active");
  });

  it("is expiring_soon within 30 days of expiry", () => {
    expect(dpaStatus("signed", new Date("2026-06-20"), now)).toBe(
      "expiring_soon",
    );
  });
});

describe("dpaNeedsAttention", () => {
  it("flags missing / expired / expiring_soon", () => {
    expect(dpaNeedsAttention("missing")).toBe(true);
    expect(dpaNeedsAttention("expired")).toBe(true);
    expect(dpaNeedsAttention("expiring_soon")).toBe(true);
  });
  it("does not flag active", () => {
    expect(dpaNeedsAttention("active")).toBe(false);
  });
});

describe("FLOW_DOWN_OBLIGATIONS", () => {
  it("covers the core §8 processor obligations", () => {
    const keys = FLOW_DOWN_OBLIGATIONS.map((o) => o.key);
    expect(keys).toEqual(
      expect.arrayContaining([
        "purpose_limitation",
        "security",
        "breach_notice",
        "subprocessor_consent",
        "deletion",
      ]),
    );
  });
});
