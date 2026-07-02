import { describe, it, expect } from "vitest";
import {
  SEBI_RE_CATEGORIES,
  SEBI_RE_TYPES,
  EXEMPT_STANDARD_CODES,
  isReCategory,
  isReType,
  isStandardApplicable,
  isStandardInScope,
  scopeStandards,
  categoryScopeSummary,
  bareStandardCode,
} from "./profile";
import { SEBI_CSCRF_STANDARDS } from "../../../prisma/seed-data/sebi-cscrf-catalog";

describe("SEBI RE profile + official graded scoping (CSCRF Exemption Table)", () => {
  it("defines exactly the five CSCRF categories", () => {
    expect(SEBI_RE_CATEGORIES.map((c) => c.key)).toEqual([
      "mii",
      "qualified",
      "mid_size",
      "small_size",
      "self_certification",
    ]);
  });

  it("validates category and RE-type keys", () => {
    expect(isReCategory("mii")).toBe(true);
    expect(isReCategory("nope")).toBe(false);
    expect(isReType(SEBI_RE_TYPES[0].key)).toBe(true);
    expect(isReType("nonsense")).toBe(false);
  });

  it("matches the official Exemption Table counts (Tables 25 & 26)", () => {
    // No exemptions for MIIs / Qualified REs.
    expect(EXEMPT_STANDARD_CODES.mii.size).toBe(0);
    expect(EXEMPT_STANDARD_CODES.qualified.size).toBe(0);
    // Mid-size: Table 26 = 9 standards.
    expect(EXEMPT_STANDARD_CODES.mid_size.size).toBe(9);
    // Small-size: Table 25 = 46 standards.
    expect(EXEMPT_STANDARD_CODES.small_size.size).toBe(46);
    // Self-certification: Table 25 + PR.IP.S14 + EV.ST.S5 = 48 standards.
    expect(EXEMPT_STANDARD_CODES.self_certification.size).toBe(48);
  });

  it("MII and Qualified carry the full framework (no exemptions)", () => {
    expect(scopeStandards(SEBI_CSCRF_STANDARDS, "mii").length).toBe(
      SEBI_CSCRF_STANDARDS.length,
    );
    expect(scopeStandards(SEBI_CSCRF_STANDARDS, "qualified").length).toBe(
      SEBI_CSCRF_STANDARDS.length,
    );
  });

  it("graded scope shrinks monotonically as the category gets smaller", () => {
    const order = [
      "mii",
      "qualified",
      "mid_size",
      "small_size",
      "self_certification",
    ] as const;
    const counts = order.map(
      (c) => scopeStandards(SEBI_CSCRF_STANDARDS, c).length,
    );
    for (let i = 1; i < counts.length; i++) {
      expect(counts[i]).toBeLessThanOrEqual(counts[i - 1]);
    }
    // smallest category still keeps a non-empty core set
    expect(counts[counts.length - 1]).toBeGreaterThan(0);
  });

  it("applies the exemption matrix by standard code", () => {
    // GV.OV.S4 is exempt for mid-size (Table 26), small & self-cert (Table 25).
    expect(isStandardApplicable("GV.OV.S4", "mid_size")).toBe(false);
    expect(isStandardApplicable("GV.OV.S4", "small_size")).toBe(false);
    expect(isStandardApplicable("GV.OV.S4", "mii")).toBe(true);
    // PR.IP.S14 is exempt only for self-certification REs.
    expect(isStandardApplicable("PR.IP.S14", "self_certification")).toBe(false);
    expect(isStandardApplicable("PR.IP.S14", "small_size")).toBe(true);
    // Seed-prefixed codes resolve the same way.
    expect(isStandardApplicable("SEBI-GV.OV.S4", "mid_size")).toBe(false);
    expect(isStandardInScope({ code: "SEBI-GV.OV.S4" }, "mii")).toBe(true);
  });

  it("bareStandardCode strips the seed prefix", () => {
    expect(bareStandardCode("SEBI-GV.OC.S1")).toBe("GV.OC.S1");
    expect(bareStandardCode("GV.OC.S1")).toBe("GV.OC.S1");
  });

  it("summary reports in-scope vs exempt counts that add up", () => {
    const s = categoryScopeSummary(SEBI_CSCRF_STANDARDS, "small_size");
    expect(s.total).toBe(SEBI_CSCRF_STANDARDS.length);
    expect(s.inScope + s.exemptCount).toBe(s.total);
  });

  it("every exempted standard code exists in the catalog (matrix ↔ catalog)", () => {
    const catalog = new Set(SEBI_CSCRF_STANDARDS.map((s) => s.code));
    for (const cat of [
      "mid_size",
      "small_size",
      "self_certification",
    ] as const) {
      for (const code of EXEMPT_STANDARD_CODES[cat]) {
        expect(catalog.has(code)).toBe(true);
      }
    }
    // Exempt counts now exactly match the official Exemption Table (Tables 25/26).
    expect(
      categoryScopeSummary(SEBI_CSCRF_STANDARDS, "mid_size").exemptCount,
    ).toBe(9);
    expect(
      categoryScopeSummary(SEBI_CSCRF_STANDARDS, "small_size").exemptCount,
    ).toBe(46);
    expect(
      categoryScopeSummary(SEBI_CSCRF_STANDARDS, "self_certification")
        .exemptCount,
    ).toBe(48);
  });
});
