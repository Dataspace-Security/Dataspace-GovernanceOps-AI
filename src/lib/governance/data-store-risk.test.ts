import { describe, it, expect } from "vitest";
import {
  isCrossBorder,
  storeRiskScore,
  riskBand,
  retentionStatus,
} from "./data-store-risk";

describe("isCrossBorder", () => {
  it("treats Indian regions as in-country", () => {
    for (const r of ["ap-south-1", "centralindia", "asia-south1", "India"]) {
      expect(isCrossBorder(r), r).toBe(false);
    }
  });

  it("flags non-Indian regions", () => {
    for (const r of ["us-east-1", "eu-west-1", "westus", "ap-southeast-1"]) {
      expect(isCrossBorder(r), r).toBe(true);
    }
  });

  it("flags foreign regions/cities that merely CONTAIN an India token (exact-match, not substring)", () => {
    // Regression: a substring match against the bare "in"/"india" tokens used
    // to wrongly treat all of these as within-India, hiding a §16 transfer.
    for (const r of [
      "berlin",
      "dublin",
      "virginia",
      "singapore",
      "beijing",
      "finland",
      "spaincentral",
    ]) {
      expect(isCrossBorder(r), r).toBe(true);
    }
  });

  it("does not over-flag an unknown/blank region", () => {
    expect(isCrossBorder(null)).toBe(false);
    expect(isCrossBorder("")).toBe(false);
    expect(isCrossBorder(undefined)).toBe(false);
  });

  it("honours a caller-supplied India allow-list (S47-2)", () => {
    // A narrower custom list than the built-in defaults.
    const list = ["india", "ap-south-1", "in-central"];
    // In the list → in-country.
    expect(isCrossBorder("ap-south-1", list)).toBe(false);
    expect(isCrossBorder("in-central", list)).toBe(false);
    // Outside the list → cross-border.
    expect(isCrossBorder("us-east-1", list)).toBe(true);
    // A built-in default region NOT covered by the (narrower) custom list flags.
    expect(isCrossBorder("asia-south1", list)).toBe(true);
  });

  it("a short admin-added code does not swallow longer foreign regions (S47-2)", () => {
    // Exact-match means an admin adding "us" only matches a region literally
    // "us" — it must NOT reclassify "us-east-1"/"us-west-2" as within-India.
    const list = ["india", "us"];
    expect(isCrossBorder("us", list)).toBe(false); // literally the added code
    expect(isCrossBorder("us-east-1", list)).toBe(true);
    expect(isCrossBorder("us-west-2", list)).toBe(true);
  });
});

describe("storeRiskScore + riskBand", () => {
  it("is low for an encrypted, in-country, non-sensitive store", () => {
    const s = storeRiskScore({
      encryptionAtRest: true,
      environment: "dev",
    });
    expect(s).toBe(0);
    expect(riskBand(s)).toBe("low");
  });

  it("escalates with sensitivity, children's data, cross-border, no encryption", () => {
    const s = storeRiskScore({
      sensitive: true,
      childrensData: true,
      crossBorder: true,
      encryptionAtRest: false,
      environment: "prod",
    });
    expect(s).toBe(100); // 30+25+20+20+5
    expect(riskBand(s)).toBe("critical");
  });

  it("caps at 100 and bands monotonically", () => {
    expect(riskBand(storeRiskScore({ encryptionAtRest: false }))).toBe(
      "medium",
    ); // 20 (no enc) + 5 (prod) = 25
    expect(
      riskBand(storeRiskScore({ sensitive: true, encryptionAtRest: false })),
    ).toBe("high"); // 30+20+5 = 55
  });
});

describe("retentionStatus", () => {
  const day = (n: number) => new Date(Date.UTC(2026, 0, 1 + n));
  const now = day(100);

  it("is n/a without a window or oldest record", () => {
    expect(retentionStatus(null, day(0), now)).toBe("n/a");
    expect(retentionStatus(90, null, now)).toBe("n/a");
  });

  it("is ok well within the window", () => {
    expect(retentionStatus(365, day(50), now)).toBe("ok"); // 50 of 365 days
  });

  it("is approaching at ≥ 90% of the window", () => {
    expect(retentionStatus(100, day(5), now)).toBe("approaching"); // 95 of 100
  });

  it("is overdue past the window", () => {
    expect(retentionStatus(30, day(0), now)).toBe("overdue"); // 100 > 30
  });
});
