import { describe, it, expect } from "vitest";
import {
  SEBI_CSCRF_STANDARDS,
  SEBI_CSCRF_FUNCTIONS,
  SEBI_CSCRF_FUNCTION_ORDER,
  SEBI_CSCRF_STANDARD_COUNT,
} from "../../prisma/seed-data/sebi-cscrf-catalog";

describe("SEBI CSCRF standalone catalog", () => {
  it("has the full official Part I standard set with unique codes", () => {
    expect(SEBI_CSCRF_STANDARD_COUNT).toBe(SEBI_CSCRF_STANDARDS.length);
    // CSCRF Part I (circular dated Aug 20, 2024) — 128 standards.
    expect(SEBI_CSCRF_STANDARD_COUNT).toBe(128);
    const codes = SEBI_CSCRF_STANDARDS.map((s) => s.code);
    expect(new Set(codes).size).toBe(codes.length);
  });

  it("matches the official per-function standard counts", () => {
    const byFn: Record<string, number> = {};
    for (const s of SEBI_CSCRF_STANDARDS) byFn[s.fn] = (byFn[s.fn] ?? 0) + 1;
    expect(byFn).toEqual({
      GV: 30,
      ID: 11,
      PR: 48,
      DE: 10,
      RS: 15,
      RC: 9,
      EV: 5,
    });
  });

  it("every standard's code prefix matches its declared function", () => {
    for (const s of SEBI_CSCRF_STANDARDS) {
      expect(s.code.startsWith(`${s.fn}.`)).toBe(true);
      expect(SEBI_CSCRF_FUNCTION_ORDER).toContain(s.fn);
      expect(SEBI_CSCRF_FUNCTIONS[s.fn]).toBeTruthy();
    }
  });

  it("covers all seven CSCRF functions", () => {
    const fns = new Set(SEBI_CSCRF_STANDARDS.map((s) => s.fn));
    for (const fn of SEBI_CSCRF_FUNCTION_ORDER) {
      expect(fns.has(fn)).toBe(true);
    }
  });

  it("has well-formed metadata (title, description, weight, evidence, clauses)", () => {
    for (const s of SEBI_CSCRF_STANDARDS) {
      expect(s.title.length).toBeGreaterThan(0);
      expect(s.description.length).toBeGreaterThan(20);
      expect(s.evidence.length).toBeGreaterThan(0);
      expect(s.riskWeight).toBeGreaterThanOrEqual(1);
      expect(s.riskWeight).toBeLessThanOrEqual(5);
      expect(Array.isArray(s.torClauses)).toBe(true);
    }
  });
});
