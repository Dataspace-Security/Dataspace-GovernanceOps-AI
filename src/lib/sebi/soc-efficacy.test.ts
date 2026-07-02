import { describe, it, expect } from "vitest";
import {
  socEfficacyCadence,
  SOC_REVIEW_STATUS_ORDER,
  SOC_TYPE_LABEL,
  summarizeSocReviews,
  type SocReviewStatus,
} from "./soc-efficacy";

describe("SEBI SOC functional-efficacy reviews", () => {
  it("re-exports the Annexure-N cadence (MII/Qualified half-yearly, rest yearly)", () => {
    expect(socEfficacyCadence("mii")).toBe("half_yearly");
    expect(socEfficacyCadence("qualified")).toBe("half_yearly");
    expect(socEfficacyCadence("small_size")).toBe("annual");
  });

  it("has the three-stage lifecycle and SOC types", () => {
    expect(SOC_REVIEW_STATUS_ORDER).toEqual([
      "planned",
      "reviewed",
      "submitted",
    ]);
    expect(SOC_TYPE_LABEL.market).toMatch(/Market/);
  });

  it("summarizes reviews and surfaces the latest efficacy", () => {
    const rows: { status: SocReviewStatus; efficacyPercent: number | null }[] =
      [
        { status: "reviewed", efficacyPercent: 88 }, // newest with a value
        { status: "submitted", efficacyPercent: 80 },
        { status: "planned", efficacyPercent: null },
      ];
    const s = summarizeSocReviews(rows);
    expect(s.total).toBe(3);
    expect(s.submitted).toBe(1);
    expect(s.inProgress).toBe(2);
    expect(s.latestEfficacy).toBe(88);
  });
});
