import { describe, it, expect } from "vitest";
import {
  evidenceFreshness,
  freshnessRollup,
  evidenceReviewItems,
} from "./control-file";

const NOW = new Date("2026-06-15T00:00:00Z");
const d = (s: string) => new Date(s);

describe("iso/control-file evidenceFreshness", () => {
  it("classifies by validUntil relative to now", () => {
    expect(evidenceFreshness(null, NOW)).toBe("none");
    expect(evidenceFreshness(d("2026-06-01"), NOW)).toBe("expired");
    expect(evidenceFreshness(d("2026-06-30"), NOW)).toBe("expiring"); // within 30d
    expect(evidenceFreshness(d("2026-12-01"), NOW)).toBe("current");
  });

  it("treats an Invalid Date as 'none' (not silently current)", () => {
    expect(evidenceFreshness(new Date("not-a-date"), NOW)).toBe("none");
  });

  it("does not expire a same-day deadline intraday (end-of-day grace)", () => {
    const afternoon = new Date("2026-06-15T14:00:00Z");
    // validUntil is today → still valid through end of day, not expired
    expect(evidenceFreshness(d("2026-06-15"), afternoon)).toBe("expiring");
    // yesterday → expired
    expect(evidenceFreshness(d("2026-06-14"), afternoon)).toBe("expired");
  });

  it("rolls up and counts stale (expired + expiring)", () => {
    const r = freshnessRollup(
      [
        { validUntil: null },
        { validUntil: d("2026-06-01") }, // expired
        { validUntil: d("2026-06-20") }, // expiring
        { validUntil: d("2027-01-01") }, // current
      ],
      NOW,
    );
    expect(r).toEqual({
      total: 4,
      current: 1,
      expiring: 1,
      expired: 1,
      none: 1,
      stale: 2,
    });
  });
});

describe("iso/control-file evidenceReviewItems", () => {
  it("derives calendar entries for dated evidence, skipping undated", () => {
    const items = evidenceReviewItems(
      [
        {
          id: "a",
          controlCode: "A.5.1",
          label: "Policy",
          validUntil: d("2026-06-01"),
        }, // expired
        {
          id: "b",
          controlCode: "A.8.8",
          label: "Scan",
          validUntil: d("2026-06-20"),
        }, // expiring
        {
          id: "c",
          controlCode: "A.8.13",
          label: "Backup",
          validUntil: d("2027-01-01"),
        }, // upcoming
        { id: "d", controlCode: "A.7.4", label: "CCTV", validUntil: null }, // skipped
      ],
      NOW,
    );
    expect(items).toHaveLength(3);
    expect(items.map((i) => i.status)).toEqual(["overdue", "due", "upcoming"]);
    expect(items[0].id).toBe("ev-a"); // namespaced to avoid obligation-id clash
    expect(items[0].type).toBe("evidence_review");
    expect(items[0].title).toContain("A.5.1");
  });
});
