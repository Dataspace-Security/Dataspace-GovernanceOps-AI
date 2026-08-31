import { describe, it, expect } from "vitest";
import {
  easeOutCubic,
  countUpValue,
  sparklinePoints,
  gaugeDegrees,
  areaChartPaths,
  donutSegments,
} from "./charts";

describe("easeOutCubic", () => {
  it("clamps and hits endpoints", () => {
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(1)).toBe(1);
    expect(easeOutCubic(-5)).toBe(0);
    expect(easeOutCubic(5)).toBe(1);
  });
  it("eases out (fast then slow)", () => {
    expect(easeOutCubic(0.5)).toBeGreaterThan(0.5);
  });
});

describe("countUpValue", () => {
  it("starts at 0 and ends at target", () => {
    expect(countUpValue(81, 0)).toBe(0);
    expect(countUpValue(81, 1)).toBe(81);
  });
  it("rounds to an integer mid-flight", () => {
    expect(Number.isInteger(countUpValue(142, 0.37))).toBe(true);
  });
});

describe("sparklinePoints", () => {
  it("returns empty for no data", () => {
    expect(sparklinePoints([])).toBe("");
  });
  it("emits one coord per value", () => {
    const pts = sparklinePoints([1, 2, 3, 4]).split(" ");
    expect(pts).toHaveLength(4);
  });
  it("maps the max value to the top (small y) and min to the bottom", () => {
    const pts = sparklinePoints([0, 10], 100, 20).split(" ");
    const y0 = Number(pts[0].split(",")[1]);
    const y1 = Number(pts[1].split(",")[1]);
    expect(y1).toBeLessThan(y0); // higher value → smaller y (upwards)
  });
  it("centres a flat series", () => {
    const pts = sparklinePoints([5, 5, 5], 100, 20).split(" ");
    const ys = pts.map((p) => Number(p.split(",")[1]));
    expect(new Set(ys).size).toBe(1);
  });
});

describe("gaugeDegrees", () => {
  it("maps 0..100 onto 0..max and clamps", () => {
    expect(gaugeDegrees(0)).toBe(0);
    expect(gaugeDegrees(100, 360)).toBe(360);
    expect(gaugeDegrees(50, 360)).toBe(180);
    expect(gaugeDegrees(150, 360)).toBe(360);
  });
});

describe("areaChartPaths", () => {
  it("returns empty for no data", () => {
    expect(areaChartPaths([])).toEqual({ line: "", area: "" });
  });
  it("builds a closed area under the line", () => {
    const { line, area } = areaChartPaths([0, 50, 100], 100, 100, {
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
    });
    expect(line.startsWith("M")).toBe(true);
    expect(area.endsWith("Z")).toBe(true);
    expect(area).toContain(line);
  });
});

describe("donutSegments", () => {
  it("returns empty when total is 0", () => {
    expect(donutSegments([{ value: 0, color: "red" }], 50, 50, 40, 10)).toEqual(
      [],
    );
  });
  it("emits one arc per non-zero segment", () => {
    const arcs = donutSegments(
      [
        { value: 2, color: "green" },
        { value: 1, color: "red" },
      ],
      50,
      50,
      40,
      10,
    );
    expect(arcs).toHaveLength(2);
    expect(arcs[0].color).toBe("green");
  });
});
