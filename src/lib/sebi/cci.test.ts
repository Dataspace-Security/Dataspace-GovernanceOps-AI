import { describe, it, expect } from "vitest";
import {
  computeCci,
  computeCciIndex,
  computeCciFromMeasures,
  cciBand,
  parameterAchievement,
  CCI_BANDS,
  CCI_PARAMETERS,
  CCI_TOTAL_WEIGHTAGE,
  type CciItem,
} from "./cci";

describe("SEBI Cyber Capability Index (CCI) — Annexure-K", () => {
  it("maps index values to the official Table-24 maturity bands", () => {
    expect(cciBand(95).key).toBe("exceptional"); // 91–100
    expect(cciBand(91).key).toBe("exceptional");
    expect(cciBand(85).key).toBe("optimal"); // 81–90
    expect(cciBand(75).key).toBe("manageable"); // 71–80
    expect(cciBand(65).key).toBe("developing"); // 61–70
    expect(cciBand(55).key).toBe("bare_minimum"); // 51–60
    expect(cciBand(50).key).toBe("fail"); // ≤50
    expect(cciBand(0).key).toBe("fail");
  });

  it("clamps out-of-range index values", () => {
    expect(cciBand(150).key).toBe("exceptional");
    expect(cciBand(-10).key).toBe("fail");
  });

  it("CCI bands are ordered high→low and cover 0", () => {
    for (let i = 1; i < CCI_BANDS.length; i++) {
      expect(CCI_BANDS[i].min).toBeLessThan(CCI_BANDS[i - 1].min);
    }
    expect(CCI_BANDS[CCI_BANDS.length - 1].min).toBe(0);
  });

  it("has exactly 23 parameters whose weightages sum to 100", () => {
    expect(CCI_PARAMETERS.length).toBe(23);
    expect(CCI_TOTAL_WEIGHTAGE).toBe(100);
    const ids = CCI_PARAMETERS.map((p) => p.measureId);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("parameterAchievement scales the measured value against the target", () => {
    const budget = CCI_PARAMETERS.find(
      (p) => p.measureId === "Security Budget Measure",
    )!;
    expect(budget.target).toBe(10);
    expect(parameterAchievement(budget, 10)).toBe(100); // meets 10% target
    expect(parameterAchievement(budget, 5)).toBe(50);
    // Lower-is-better target (physical security incidents, target 0%).
    const phys = CCI_PARAMETERS.find(
      (p) => p.measureId === "Physical Security Incidents Measure",
    )!;
    expect(phys.target).toBe(0);
    expect(parameterAchievement(phys, 0)).toBe(100);
    expect(parameterAchievement(phys, 30)).toBe(70);
  });

  it("computeCciIndex weights per-parameter achievement (full filing → /100)", () => {
    // All 23 parameters at full achievement → 100.
    const full = new Map(CCI_PARAMETERS.map((p) => [p.measureId, 100]));
    const r = computeCciIndex(full);
    expect(r.index).toBe(100);
    expect(r.scored).toBe(23);
    expect(r.weightBasis).toBe(100);
    expect(r.band.key).toBe("exceptional");

    // Only the two heaviest params (Vulnerability 18% + Risk Management 8%) met,
    // everything else 0 → 26/100 weighted but normalised over scored basis = 100
    // is wrong; with all 23 scored and only two at 100, index = 26.
    const mostlyZero = new Map(CCI_PARAMETERS.map((p) => [p.measureId, 0]));
    mostlyZero.set("Vulnerability Measure", 100);
    mostlyZero.set("Risk Management", 100);
    expect(computeCciIndex(mostlyZero).index).toBe(26);
  });

  it("excludes parameters with no data and normalises over the scored basis", () => {
    // Only one parameter scored (achievement 80) → index 80 (normalised).
    const partial = new Map<string, number | null>([
      ["Vulnerability Measure", 80],
    ]);
    const r = computeCciIndex(partial);
    expect(r.index).toBe(80);
    expect(r.scored).toBe(1);
    expect(r.weightBasis).toBe(18);
  });

  it("indicative computeCci derives parameter achievement from linked standards", () => {
    // Vulnerability Measure links to DE.CM.S5; implemented → achievement 100.
    const items: CciItem[] = [
      { code: "DE.CM.S5", status: "implemented", applicable: true },
    ];
    const r = computeCci(items);
    expect(r.index).toBe(100); // only scored parameter(s) normalised
    expect(r.scored).toBeGreaterThanOrEqual(1);
  });

  it("computeCciFromMeasures converts measured values to the weighted index (#295)", () => {
    // Every parameter measured exactly at its target → 100% achievement → 100.
    const atTarget = new Map(
      CCI_PARAMETERS.map((p) => [p.measureId, p.target]),
    );
    const full = computeCciFromMeasures(atTarget);
    expect(full.index).toBe(100);
    expect(full.scored).toBe(23);
    expect(full.band.key).toBe("exceptional");

    // Only the heaviest parameter measured (Vulnerability, 18%) at target → index
    // 100 normalised over the scored basis of 18.
    const one = new Map<string, number | null>([
      [
        "Vulnerability Measure",
        CCI_PARAMETERS.find((p) => p.measureId === "Vulnerability Measure")!
          .target,
      ],
    ]);
    const partial = computeCciFromMeasures(one);
    expect(partial.scored).toBe(1);
    expect(partial.weightBasis).toBe(18);
    expect(partial.index).toBe(100);

    // No measures → 0 / Fail.
    expect(computeCciFromMeasures(new Map()).index).toBe(0);
    expect(computeCciFromMeasures(new Map()).band.key).toBe("fail");
  });

  it("returns 0/Fail when nothing is scorable", () => {
    expect(computeCci([]).index).toBe(0);
    expect(computeCci([]).band.key).toBe("fail");
    expect(
      computeCci([{ code: "DE.CM.S5", status: "na", applicable: true }]).index,
    ).toBe(0);
  });
});
