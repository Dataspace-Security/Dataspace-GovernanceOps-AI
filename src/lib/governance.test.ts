import { describe, it, expect } from "vitest";
import {
  vendorRisk,
  computeMaturity,
  domainScore,
  riskOf,
  buildHeatMap,
  riskZone,
  maturityFromScore,
  dataStoreRiskInputs,
} from "./governance";

describe("vendorRisk", () => {
  it("is low when the vendor doesn't process PII", () => {
    expect(
      vendorRisk({
        processesPII: false,
        dpaSigned: false,
        securityAssessed: false,
      }),
    ).toBe("low");
  });
  it("is high when PII is processed with no DPA and no security assessment", () => {
    expect(
      vendorRisk({
        processesPII: true,
        dpaSigned: false,
        securityAssessed: false,
      }),
    ).toBe("high");
  });
  it("is medium with a DPA but no security assessment", () => {
    expect(
      vendorRisk({
        processesPII: true,
        dpaSigned: true,
        securityAssessed: false,
      }),
    ).toBe("med");
  });
  it("is low when fully covered and onshore", () => {
    expect(
      vendorRisk({
        processesPII: true,
        dpaSigned: true,
        securityAssessed: true,
        dataLocation: "India",
      }),
    ).toBe("low");
  });
  it("adds risk for offshore data location", () => {
    expect(
      vendorRisk({
        processesPII: true,
        dpaSigned: true,
        securityAssessed: true,
        dataLocation: "US-East",
      }),
    ).toBe("med");
  });
});

describe("computeMaturity", () => {
  it("derives current/target levels and per-dimension breakdown", () => {
    const m = computeMaturity(53, [
      { category: "Security", score: 80 },
      { category: "Consent", score: 20 },
    ]);
    expect(m.currentLevel).toBe("L3_managed");
    expect(m.targetLevel).toBe("L4_measured");
    expect(m.byDimension.find((d) => d.name === "Security")?.level).toBe(
      "L5_optimized",
    );
    expect(m.estimatedEffortMonths).toBeGreaterThan(0);
  });
  it("caps target at L5", () => {
    expect(computeMaturity(95, []).targetLevel).toBe("L5_optimized");
  });
});

describe("domainScore", () => {
  it("returns 0 for no responses", () => {
    expect(domainScore({})).toBe(0);
  });
  it("computes a percentage of the max", () => {
    expect(domainScore({ a: 2, b: 1, c: 0 })).toBe(50); // 3 / 6
    expect(domainScore({ a: 2, b: 2 })).toBe(100);
  });
});

describe("risk heat map", () => {
  it("maps weight→impact and status→likelihood", () => {
    expect(
      riskOf({ controlTitle: "x", riskWeight: 5, status: "not_implemented" }),
    ).toEqual({
      likelihood: "high",
      impact: "high",
    });
    expect(
      riskOf({ controlTitle: "x", riskWeight: 2, status: "partial" }),
    ).toEqual({
      likelihood: "med",
      impact: "low",
    });
  });
  it("buckets controls into cells", () => {
    const grid = buildHeatMap([
      { controlTitle: "A", riskWeight: 5, status: "not_implemented" },
      { controlTitle: "B", riskWeight: 5, status: "not_implemented" },
      { controlTitle: "C", riskWeight: 2, status: "partial" },
    ]);
    expect(grid["high:high"]).toEqual(["A", "B"]);
    expect(grid["med:low"]).toEqual(["C"]);
  });
  it("zones cells green/amber/red", () => {
    expect(riskZone("high", "high")).toBe("high");
    expect(riskZone("med", "low")).toBe("med");
    expect(riskZone("low", "low")).toBe("low");
  });
});

describe("dataStoreRiskInputs", () => {
  it("maps high-risk stores to the high/high cell", () => {
    const inputs = dataStoreRiskInputs([
      {
        name: "User DB",
        risk: 80,
        crossBorder: true,
        encryptionAtRest: false,
        sensitive: true,
        childrensData: false,
        environment: "prod",
        accessCount: 0,
      },
    ]);
    expect(inputs).toHaveLength(1);
    expect(inputs[0]._likelihood).toBe("high");
    expect(inputs[0]._impact).toBe("high");
    expect(inputs[0].controlTitle).toContain("User DB");
    expect(inputs[0].controlTitle).toContain("Sec.16 cross-border");
    expect(inputs[0].controlTitle).toContain("sensitive");
  });
  it("maps low-risk stores to the low/low cell", () => {
    const inputs = dataStoreRiskInputs([
      {
        name: "Cache",
        risk: 10,
        crossBorder: false,
        encryptionAtRest: true,
        sensitive: false,
        childrensData: false,
        environment: "staging",
        accessCount: 0,
      },
    ]);
    expect(inputs[0]._likelihood).toBe("low");
    expect(inputs[0]._impact).toBe("low");
    expect(inputs[0].controlTitle).toContain("no access controls");
  });
  it("returns empty array for no stores", () => {
    expect(dataStoreRiskInputs([])).toEqual([]);
  });
});

describe("maturityFromScore", () => {
  it("bands across levels", () => {
    expect(maturityFromScore(10)).toBe("L1_ad_hoc");
    expect(maturityFromScore(85)).toBe("L5_optimized");
  });
});
