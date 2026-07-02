import { describe, it, expect } from "vitest";
import {
  riskScore,
  riskBand,
  worstBand,
  dpiaResidualRisk,
  summarizeDpia,
} from "./risk";

describe("riskScore", () => {
  it("multiplies clamped 1–5 inputs", () => {
    expect(riskScore(5, 5)).toBe(25);
    expect(riskScore(1, 1)).toBe(1);
  });
  it("clamps out-of-range inputs", () => {
    expect(riskScore(9, 9)).toBe(25);
    expect(riskScore(0, 3)).toBe(3);
  });
});

describe("riskBand", () => {
  it("maps scores to bands at the boundaries", () => {
    expect(riskBand(4)).toBe("low");
    expect(riskBand(5)).toBe("medium");
    expect(riskBand(9)).toBe("medium");
    expect(riskBand(10)).toBe("high");
    expect(riskBand(16)).toBe("high");
    expect(riskBand(20)).toBe("severe");
  });
});

describe("worstBand", () => {
  it("returns low for an empty list", () => {
    expect(worstBand([])).toBe("low");
  });
  it("picks the highest-order band", () => {
    expect(worstBand(["low", "high", "medium"])).toBe("high");
    expect(worstBand(["severe", "low"])).toBe("severe");
  });
});

describe("dpiaResidualRisk", () => {
  it("is low with no risks", () => {
    expect(dpiaResidualRisk([])).toBe("low");
  });
  it("uses the worst un-mitigated risk", () => {
    expect(
      dpiaResidualRisk([
        { likelihood: 5, severity: 5 }, // severe
        { likelihood: 1, severity: 1 }, // low
      ]),
    ).toBe("severe");
  });
  it("drops a mitigated risk by one band", () => {
    // 5×5 = 25 severe → mitigated → high
    expect(
      dpiaResidualRisk([{ likelihood: 5, severity: 5, mitigated: true }]),
    ).toBe("high");
  });
  it("never drops below low", () => {
    expect(
      dpiaResidualRisk([{ likelihood: 1, severity: 1, mitigated: true }]),
    ).toBe("low");
  });
});

describe("summarizeDpia", () => {
  it("reports inherent + residual bands and open-risk count", () => {
    expect(
      summarizeDpia(
        { inherentLikelihood: 4, inherentSeverity: 4 }, // 16 → high
        [
          { likelihood: 5, severity: 5, mitigated: true }, // → high
          { likelihood: 2, severity: 2 }, // → low, open
        ],
      ),
    ).toEqual({ inherentBand: "high", residualBand: "high", openRisks: 1 });
  });
});
