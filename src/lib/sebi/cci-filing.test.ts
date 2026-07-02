import { describe, it, expect } from "vitest";
import {
  CCI_FILING_STATUS_ORDER,
  cciFilingProfile,
  bandKeyForIndex,
  summarizeCciFilings,
  type CciFilingStatus,
} from "./cci-filing";

describe("SEBI CCI filing lifecycle", () => {
  it("has the four-stage lifecycle", () => {
    expect(CCI_FILING_STATUS_ORDER).toEqual([
      "planned",
      "assessed",
      "it_committee_approved",
      "submitted",
    ]);
  });

  it("applies only to MIIs (third-party, half-yearly) and Qualified REs (self, yearly)", () => {
    expect(cciFilingProfile("mii")).toEqual({
      applies: true,
      method: "third_party",
      cadence: "half_yearly",
    });
    expect(cciFilingProfile("qualified")).toEqual({
      applies: true,
      method: "self",
      cadence: "annual",
    });
    for (const cat of [
      "mid_size",
      "small_size",
      "self_certification",
    ] as const) {
      expect(cciFilingProfile(cat).applies).toBe(false);
    }
  });

  it("maps a recorded index to its Table-24 band key", () => {
    expect(bandKeyForIndex(95)).toBe("exceptional");
    expect(bandKeyForIndex(75)).toBe("manageable");
    expect(bandKeyForIndex(40)).toBe("fail");
    expect(bandKeyForIndex(null)).toBeNull();
  });

  it("summarizes filings and surfaces the latest recorded index", () => {
    const rows: { status: CciFilingStatus; indexValue: number | null }[] = [
      { status: "assessed", indexValue: 82 }, // newest with an index
      { status: "submitted", indexValue: 75 },
      { status: "planned", indexValue: null },
    ];
    const s = summarizeCciFilings(rows);
    expect(s.total).toBe(3);
    expect(s.submitted).toBe(1);
    expect(s.inProgress).toBe(2);
    expect(s.latestIndex).toBe(82);
  });

  it("reports null latest index when no filing has been assessed", () => {
    const s = summarizeCciFilings([{ status: "planned", indexValue: null }]);
    expect(s.latestIndex).toBeNull();
  });
});
