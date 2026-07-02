import { describe, it, expect } from "vitest";
import {
  ISO_27001_ANNEX_A,
  ISO_27001_CLAUSES,
  ISO_27001_FRAMEWORK,
  ISO_THEME,
  type IsoTheme,
} from "../../prisma/seed-data/iso-27001-catalog";

describe("ISO/IEC 27001:2022 standalone catalog", () => {
  it("has all 93 Annex A controls with unique codes", () => {
    expect(ISO_27001_ANNEX_A.length).toBe(93);
    const codes = ISO_27001_ANNEX_A.map((c) => c.code);
    expect(new Set(codes).size).toBe(codes.length);
  });

  it("matches the 2022 per-theme control counts", () => {
    const byTheme: Record<IsoTheme, number> = {
      organizational: 0,
      people: 0,
      physical: 0,
      technological: 0,
    };
    for (const c of ISO_27001_ANNEX_A) byTheme[c.theme]++;
    expect(byTheme).toEqual({
      organizational: 37,
      people: 8,
      physical: 14,
      technological: 34,
    });
  });

  it("uses the correct Annex A code prefix per theme", () => {
    const annexOf = (code: string) => code.split(".").slice(0, 2).join(".");
    for (const c of ISO_27001_ANNEX_A) {
      expect(annexOf(c.code)).toBe(ISO_THEME[c.theme].annex);
    }
  });

  it("covers the mandatory ISMS clauses 4–10", () => {
    const clauses = new Set(ISO_27001_CLAUSES.map((c) => c.clause));
    expect([...clauses].sort((a, b) => a - b)).toEqual([4, 5, 6, 7, 8, 9, 10]);
    // The SoA + internal audit + management review anchors must exist.
    const codes = ISO_27001_CLAUSES.map((c) => c.code);
    for (const required of ["6.1.3", "9.2", "9.3", "10.2"]) {
      expect(codes).toContain(required);
    }
    expect(new Set(codes).size).toBe(codes.length);
  });

  it("every control + clause carries intent/requirement + evidence", () => {
    for (const c of ISO_27001_ANNEX_A) {
      expect(c.intent.length).toBeGreaterThan(0);
      expect(c.evidence.length).toBeGreaterThan(0);
      expect(c.riskWeight).toBeGreaterThanOrEqual(1);
      expect(c.riskWeight).toBeLessThanOrEqual(5);
    }
    for (const cl of ISO_27001_CLAUSES) {
      expect(cl.requirement.length).toBeGreaterThan(0);
      expect(cl.evidence.length).toBeGreaterThan(0);
    }
  });

  it("declares the standalone framework key", () => {
    expect(ISO_27001_FRAMEWORK.key).toBe("iso_27001");
  });
});
