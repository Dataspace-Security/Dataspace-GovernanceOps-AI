import { describe, it, expect } from "vitest";
import { trustScore, forecastReadiness } from "./trust-score";

describe("trustScore", () => {
  it("is a weighted blend of the three inputs", () => {
    // 0.6*80 + 0.25*60 + 0.15*40 = 48 + 15 + 6 = 69
    expect(
      trustScore({ readiness: 80, evidenceCoverage: 60, monitoringHealth: 40 }),
    ).toBe(69);
  });

  it("returns 100 when everything is perfect", () => {
    expect(
      trustScore({
        readiness: 100,
        evidenceCoverage: 100,
        monitoringHealth: 100,
      }),
    ).toBe(100);
  });

  it("returns 0 when nothing is in place", () => {
    expect(
      trustScore({ readiness: 0, evidenceCoverage: 0, monitoringHealth: 0 }),
    ).toBe(0);
  });

  it("weights readiness most heavily", () => {
    const high = trustScore({
      readiness: 100,
      evidenceCoverage: 0,
      monitoringHealth: 0,
    });
    const low = trustScore({
      readiness: 0,
      evidenceCoverage: 100,
      monitoringHealth: 100,
    });
    expect(high).toBeGreaterThan(low);
    expect(high).toBe(60);
    expect(low).toBe(40);
  });
});

describe("forecastReadiness", () => {
  it("projects the closeable share of work onto the remaining gap", () => {
    // current 50, all 4 open tasks due soon → completionRate 1 → forecast 100
    expect(forecastReadiness(50, 4, 4).forecast).toBe(100);
  });

  it("projects a partial gain when only some tasks are due soon", () => {
    // current 60, 1 of 4 due soon → rate .25 → 60 + 40*.25 = 70
    expect(forecastReadiness(60, 1, 4).forecast).toBe(70);
  });

  it("forecasts no change when there is no open work", () => {
    expect(forecastReadiness(72, 0, 0).forecast).toBe(72);
  });

  it("never exceeds 100 or drops below the current value", () => {
    const f = forecastReadiness(95, 10, 10);
    expect(f.forecast).toBeLessThanOrEqual(100);
    expect(f.forecast).toBeGreaterThanOrEqual(f.current);
  });

  it("defaults the horizon to 60 days", () => {
    expect(forecastReadiness(50, 0, 0).horizonDays).toBe(60);
  });
});
