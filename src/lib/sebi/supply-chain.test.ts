import { describe, it, expect } from "vitest";
import {
  SBOM_CONTENT_FIELDS,
  socEfficacyCadence,
  summarizeSupplyChain,
  type SupplyChainEntryInput,
} from "./supply-chain";

describe("SEBI supply-chain / SBOM register", () => {
  it("lists the official SBOM content fields (GV.SC.S5)", () => {
    expect(SBOM_CONTENT_FIELDS.length).toBe(9);
    expect(SBOM_CONTENT_FIELDS[0]).toMatch(/License/i);
    expect(SBOM_CONTENT_FIELDS).toContain("Encryption used");
  });

  it("applies the Annexure-N SOC efficacy cadence", () => {
    expect(socEfficacyCadence("mii")).toBe("half_yearly");
    expect(socEfficacyCadence("qualified")).toBe("half_yearly");
    expect(socEfficacyCadence("mid_size")).toBe("annual");
    expect(socEfficacyCadence("small_size")).toBe("annual");
    expect(socEfficacyCadence("self_certification")).toBe("annual");
  });

  it("summarizes SBOM coverage over CRITICAL entries + concentration risk", () => {
    const rows: SupplyChainEntryInput[] = [
      { critical: true, sbomObtained: true, concentrationRisk: false },
      { critical: true, sbomObtained: false, concentrationRisk: true },
      { critical: false, sbomObtained: false, concentrationRisk: true },
    ];
    const s = summarizeSupplyChain(rows);
    expect(s.total).toBe(3);
    expect(s.critical).toBe(2);
    expect(s.sbomCovered).toBe(1);
    expect(s.sbomCoveragePct).toBe(50); // 1 of 2 critical
    expect(s.concentrationRisk).toBe(2);
  });

  it("reports 100% SBOM coverage when there are no critical entries", () => {
    const s = summarizeSupplyChain([
      { critical: false, sbomObtained: false, concentrationRisk: false },
    ]);
    expect(s.sbomCoveragePct).toBe(100);
    expect(s.critical).toBe(0);
  });
});
