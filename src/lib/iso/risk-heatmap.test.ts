import { describe, it, expect } from "vitest";
import { riskHeatMap, bandTone, RISK_AXIS } from "./risk-heatmap";

describe("riskHeatMap", () => {
  it("builds a full 25-cell inherent grid ordered impact 5→1, likelihood 1→5", () => {
    const { inherent } = riskHeatMap([]);
    expect(inherent.cells).toHaveLength(25);
    expect(inherent.cells[0]).toMatchObject({ impact: 5, likelihood: 1 });
    expect(inherent.cells[4]).toMatchObject({ impact: 5, likelihood: 5 });
    expect(inherent.cells[24]).toMatchObject({ impact: 1, likelihood: 5 });
    // empty register → nothing placed
    expect(inherent.placed).toBe(0);
    expect(inherent.peak).toBeNull();
  });

  it("places risks in the right cell and bands them by score", () => {
    const { inherent } = riskHeatMap([
      { likelihood: 5, impact: 5 }, // score 25 → critical
      { likelihood: 5, impact: 5 },
      { likelihood: 1, impact: 1 }, // score 1 → low
    ]);
    expect(inherent.placed).toBe(3);
    const worst = inherent.cells.find(
      (c) => c.likelihood === 5 && c.impact === 5,
    )!;
    expect(worst).toMatchObject({ count: 2, band: "critical", score: 25 });
    expect(inherent.byBand.critical).toBe(2);
    expect(inherent.byBand.low).toBe(1);
    expect(inherent.peak).toMatchObject({ likelihood: 5, impact: 5, count: 2 });
  });

  it("excludes closed risks from both grids", () => {
    const { inherent } = riskHeatMap([
      { likelihood: 3, impact: 3, status: "open" },
      { likelihood: 4, impact: 4, status: "closed" },
    ]);
    expect(inherent.placed).toBe(1);
  });

  it("residual grid only counts risks with both residual values, and tracks missing", () => {
    const map = riskHeatMap([
      { likelihood: 5, impact: 5, residualLikelihood: 2, residualImpact: 2 },
      { likelihood: 4, impact: 4 }, // no residual recorded
      { likelihood: 3, impact: 3, residualLikelihood: 1, residualImpact: null },
    ]);
    expect(map.residual.placed).toBe(1);
    expect(map.residualMissing).toBe(2);
    const cell = map.residual.cells.find(
      (c) => c.likelihood === 2 && c.impact === 2,
    )!;
    expect(cell.count).toBe(1);
  });

  it("measures band movement inherent→residual", () => {
    const map = riskHeatMap([
      // critical (25) → low (4): improved
      { likelihood: 5, impact: 5, residualLikelihood: 2, residualImpact: 2 },
      // medium (9) → medium (6): unchanged band
      { likelihood: 3, impact: 3, residualLikelihood: 2, residualImpact: 3 },
      // low (2) → high (12): worsened
      { likelihood: 1, impact: 2, residualLikelihood: 4, residualImpact: 3 },
    ]);
    expect(map.movement).toEqual({ improved: 1, unchanged: 1, worsened: 1 });
  });

  it("clamps out-of-range coordinates onto the grid", () => {
    const { inherent } = riskHeatMap([{ likelihood: 9, impact: 0 }]);
    const cell = inherent.cells.find(
      (c) => c.likelihood === 5 && c.impact === 1,
    )!;
    expect(cell.count).toBe(1);
  });

  it("maps bands to the 3-tone palette (critical→high)", () => {
    expect(bandTone("low")).toBe("low");
    expect(bandTone("medium")).toBe("med");
    expect(bandTone("high")).toBe("high");
    expect(bandTone("critical")).toBe("high");
    expect(RISK_AXIS).toEqual([1, 2, 3, 4, 5]);
  });
});
