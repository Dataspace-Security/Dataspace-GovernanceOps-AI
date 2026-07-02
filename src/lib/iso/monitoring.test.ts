import { describe, it, expect } from "vitest";
import {
  cadenceDays,
  measurementFreshness,
  monitoringRollup,
  measureReviewItems,
  parseMeasureValue,
  measurementTrend,
  type MeasureLite,
} from "./monitoring";

const DAY = 24 * 60 * 60 * 1000;
const now = new Date("2026-06-16T00:00:00.000Z");
const daysAgo = (n: number) => new Date(now.getTime() - n * DAY);

const measure = (over: Partial<MeasureLite> = {}): MeasureLite => ({
  status: "active",
  method: "Sample 20 changes, count unauthorised",
  lastResult: "1.2%",
  lastMeasuredAt: daysAgo(5),
  cadence: "monthly",
  ...over,
});

describe("iso/monitoring cadence", () => {
  it("maps cadence to days; continuous has no due date", () => {
    expect(cadenceDays("weekly")).toBe(7);
    expect(cadenceDays("monthly")).toBe(30);
    expect(cadenceDays("quarterly")).toBe(91);
    expect(cadenceDays("annual")).toBe(365);
    expect(cadenceDays("continuous")).toBeNull();
    expect(cadenceDays("nonsense")).toBeNull();
  });
});

describe("iso/monitoring freshness", () => {
  it("is never until measured", () => {
    expect(measurementFreshness(null, "monthly", now)).toBe("never");
  });
  it("is current within one cadence, overdue past it", () => {
    expect(measurementFreshness(daysAgo(10), "monthly", now)).toBe("current");
    expect(measurementFreshness(daysAgo(40), "monthly", now)).toBe("overdue");
  });
  it("continuous with a result is always current", () => {
    expect(measurementFreshness(daysAgo(999), "continuous", now)).toBe(
      "current",
    );
  });
});

describe("iso/monitoring rollup", () => {
  it("counts method/result/overdue/never over active measures only", () => {
    const r = monitoringRollup(
      [
        measure(), // active, method, result, current
        measure({ lastMeasuredAt: daysAgo(40) }), // active, overdue
        measure({ method: null, lastResult: null, lastMeasuredAt: null }), // active, no method, never
        measure({ status: "retired", lastMeasuredAt: daysAgo(40) }), // excluded
      ],
      now,
    );
    expect(r.total).toBe(4);
    expect(r.active).toBe(3);
    expect(r.withMethod).toBe(2);
    expect(r.withResult).toBe(2);
    expect(r.overdue).toBe(1);
    expect(r.never).toBe(1);
    expect(r.currentPct).toBe(33); // 1 current of 3 active
    expect(r.performed).toBe(true);
  });
  it("performed is false and currentPct 0 when nothing measured", () => {
    const r = monitoringRollup(
      [measure({ lastResult: null, lastMeasuredAt: null })],
      now,
    );
    expect(r.performed).toBe(false);
    expect(r.withResult).toBe(0);
    expect(r.currentPct).toBe(0);
    expect(r.never).toBe(1);
  });
  it("treats whitespace-only result/method as absent", () => {
    const r = monitoringRollup(
      [measure({ method: "   ", lastResult: "  " })],
      now,
    );
    expect(r.withMethod).toBe(0);
    expect(r.withResult).toBe(0);
    expect(r.performed).toBe(false);
  });
});

describe("iso/monitoring calendar items", () => {
  it("schedules next measurement for active periodic measures only", () => {
    const items = measureReviewItems(
      [
        // monthly, measured 40d ago → next due 10d ago → overdue
        {
          id: "a",
          name: "Unauthorised changes",
          monitorRole: "SecOps",
          status: "active",
          cadence: "monthly",
          lastMeasuredAt: daysAgo(40),
        },
        // monthly, measured 20d ago → next due in 10d → due (within 14d)
        {
          id: "b",
          name: "Patch latency",
          monitorRole: null,
          status: "active",
          cadence: "monthly",
          lastMeasuredAt: daysAgo(20),
        },
        // quarterly, measured 5d ago → next due in 86d → upcoming
        {
          id: "c",
          name: "Access review",
          monitorRole: null,
          status: "active",
          cadence: "quarterly",
          lastMeasuredAt: daysAgo(5),
        },
        // continuous → no scheduled date
        {
          id: "d",
          name: "IDS alerts",
          monitorRole: null,
          status: "active",
          cadence: "continuous",
          lastMeasuredAt: daysAgo(1),
        },
        // never measured → no scheduled date
        {
          id: "e",
          name: "New measure",
          monitorRole: null,
          status: "active",
          cadence: "monthly",
          lastMeasuredAt: null,
        },
        // retired → excluded
        {
          id: "f",
          name: "Old measure",
          monitorRole: null,
          status: "retired",
          cadence: "monthly",
          lastMeasuredAt: daysAgo(40),
        },
      ],
      now,
    );
    expect(items.map((i) => i.id)).toEqual(["mea-a", "mea-b", "mea-c"]);
    expect(items.map((i) => i.status)).toEqual(["overdue", "due", "upcoming"]);
    expect(items[0].type).toBe("measurement_due");
    expect(items[0].title).toContain("Unauthorised changes");
  });
});

describe("parseMeasureValue", () => {
  it("extracts the leading number, tolerating units/%/currency/commas", () => {
    expect(parseMeasureValue("1.8%")).toBe(1.8);
    expect(parseMeasureValue("$1,200")).toBe(1200);
    expect(parseMeasureValue(">= 99.9")).toBe(99.9);
    expect(parseMeasureValue("-3 incidents")).toBe(-3);
  });

  it("returns null for non-numeric or empty results", () => {
    expect(parseMeasureValue("pass")).toBeNull();
    expect(parseMeasureValue("")).toBeNull();
    expect(parseMeasureValue(null)).toBeNull();
  });
});

describe("measurementTrend", () => {
  it("builds a chronological numeric series and counts every reading", () => {
    const t = measurementTrend([
      { value: "3%" },
      { value: "pass" }, // non-numeric: counted but not charted
      { value: "2%" },
      { value: "1%" },
    ]);
    expect(t.values).toEqual([3, 2, 1]);
    expect(t.count).toBe(4);
    expect(t.delta).toBe(-2);
    expect(t.direction).toBe("down");
  });

  it("reports up / flat directions", () => {
    expect(measurementTrend([{ value: "1" }, { value: "5" }]).direction).toBe(
      "up",
    );
    expect(measurementTrend([{ value: "2" }, { value: "2" }]).direction).toBe(
      "flat",
    );
  });

  it("has no direction with fewer than two numeric points", () => {
    const t = measurementTrend([{ value: "1%" }, { value: "pass" }]);
    expect(t.values).toEqual([1]);
    expect(t.delta).toBeNull();
    expect(t.direction).toBe("none");
  });
});
