import { describe, it, expect } from "vitest";
import {
  SEBI_POLICY_CATALOG,
  getPolicyCatalogEntry,
} from "./sebi-policy-catalog";
import { SEBI_POLICY_TITLES } from "./sebi-policy-templates";
import { SEBI_CSCRF_STANDARDS } from "../../prisma/seed-data/sebi-cscrf-catalog";

const STANDARD_CODES = new Set(SEBI_CSCRF_STANDARDS.map((s) => s.code));

describe("SEBI policy catalog", () => {
  it("cites only real CSCRF standard codes (no fabricated mandates)", () => {
    for (const entry of SEBI_POLICY_CATALOG) {
      expect(entry.mandatedBy.length).toBeGreaterThan(0);
      for (const code of entry.mandatedBy) {
        expect(
          STANDARD_CODES.has(code),
          `${entry.key} cites unknown ${code}`,
        ).toBe(true);
      }
    }
  });

  it("has unique keys", () => {
    const keys = SEBI_POLICY_CATALOG.map((e) => e.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("covers every templated SEBI policy type with a matching key", () => {
    for (const type of Object.keys(SEBI_POLICY_TITLES)) {
      const entry = getPolicyCatalogEntry(type);
      expect(entry, `missing catalog entry for ${type}`).toBeDefined();
      // For templated policies the catalog key equals the sebiPolicyType so the
      // register key and the rule-template selector stay in lockstep.
      expect(entry?.sebiPolicyType).toBe(type);
    }
  });
});
