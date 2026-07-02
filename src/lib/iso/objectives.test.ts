import { describe, it, expect } from "vitest";
import {
  objectiveProgressPct,
  objectivesRollup,
  objectiveReviewItems,
  isMeasurableObjective,
  type ObjectiveLite,
} from "./objectives";

const measurable = (over: Partial<ObjectiveLite> = {}): ObjectiveLite => ({
  status: "in_progress",
  metric: "Phishing click-through rate",
  baseline: 20,
  target: 5,
  current: 12,
  dueDate: null,
  ...over,
});

describe("iso/objectives progress", () => {
  it("computes % toward an increase target", () => {
    expect(objectiveProgressPct(0, 100, 40)).toBe(40);
    expect(objectiveProgressPct(50, 100, 75)).toBe(50);
  });
  it("computes % toward a reduction target", () => {
    // baseline 20 → target 5, current 12 = 8/15 of the way = 53%
    expect(objectiveProgressPct(20, 5, 12)).toBe(53);
    expect(objectiveProgressPct(20, 5, 5)).toBe(100);
  });
  it("clamps out-of-range progress to 0..100", () => {
    expect(objectiveProgressPct(0, 100, 150)).toBe(100);
    expect(objectiveProgressPct(0, 100, -10)).toBe(0);
  });
  it("baseline === target is met only when current reaches it", () => {
    expect(objectiveProgressPct(5, 5, 5)).toBe(100);
    expect(objectiveProgressPct(5, 5, 4)).toBe(0);
  });
  it("is null when target or current is missing", () => {
    expect(objectiveProgressPct(0, null, 5)).toBeNull();
    expect(objectiveProgressPct(0, 100, null)).toBeNull();
  });
  it("treats a missing baseline as 0", () => {
    expect(objectiveProgressPct(null, 100, 25)).toBe(25);
  });
});

describe("iso/objectives measurability", () => {
  it("needs both a metric and a numeric target", () => {
    expect(isMeasurableObjective({ metric: "x", target: 5 })).toBe(true);
    expect(isMeasurableObjective({ metric: "x", target: null })).toBe(false);
    expect(isMeasurableObjective({ metric: "  ", target: 5 })).toBe(false);
    expect(isMeasurableObjective({ metric: null, target: 5 })).toBe(false);
  });
});

describe("iso/objectives rollup", () => {
  const now = new Date("2026-06-16T00:00:00.000Z");
  it("counts active/achieved/missed and averages measurable progress", () => {
    const r = objectivesRollup(
      [
        measurable({ baseline: 0, target: 100, current: 40 }), // active, 40%
        measurable({
          status: "planned",
          baseline: 0,
          target: 100,
          current: 60,
        }), // active, 60%
        measurable({ status: "achieved" }),
        measurable({ status: "missed" }),
        // active but NOT measurable (no target) → counts active, not measurable
        {
          status: "in_progress",
          metric: "narrative",
          baseline: null,
          target: null,
          current: null,
          dueDate: null,
        },
      ],
      now,
    );
    expect(r.total).toBe(5);
    expect(r.active).toBe(3);
    expect(r.achieved).toBe(1);
    expect(r.missed).toBe(1);
    expect(r.measurable).toBe(2);
    expect(r.avgProgressPct).toBe(50); // (40 + 60) / 2
    expect(r.measurablePct).toBe(67); // 2 of 3 active
    expect(r.hasMeasurable).toBe(true);
  });
  it("flags overdue active objectives only", () => {
    const r = objectivesRollup(
      [
        measurable({ dueDate: new Date("2026-01-01T00:00:00.000Z") }), // overdue
        measurable({ dueDate: new Date("2026-12-01T00:00:00.000Z") }), // future
        // a missed objective in the past is NOT counted as overdue (not active)
        measurable({
          status: "missed",
          dueDate: new Date("2026-01-01T00:00:00.000Z"),
        }),
      ],
      now,
    );
    expect(r.overdue).toBe(1);
  });
  it("is vacuously 100% measurable with no active objectives", () => {
    const r = objectivesRollup([measurable({ status: "achieved" })], now);
    expect(r.active).toBe(0);
    expect(r.measurablePct).toBe(100);
    expect(r.avgProgressPct).toBe(0);
    expect(r.hasMeasurable).toBe(true);
  });
  it("a cancelled measurable objective does not satisfy the 6.2 gate", () => {
    const r = objectivesRollup([measurable({ status: "cancelled" })], now);
    expect(r.hasMeasurable).toBe(false);
  });
});

describe("iso/objectives calendar items", () => {
  const now = new Date("2026-06-16T00:00:00.000Z");
  it("maps active objectives with a due date to overdue/due/upcoming", () => {
    const items = objectiveReviewItems(
      [
        {
          id: "a",
          title: "Reduce phishing",
          ownerRole: "CISO",
          status: "in_progress",
          dueDate: new Date("2026-01-01T00:00:00.000Z"),
        },
        {
          id: "b",
          title: "Patch SLA",
          ownerRole: null,
          status: "planned",
          dueDate: new Date("2026-06-30T00:00:00.000Z"),
        },
        {
          id: "c",
          title: "Backups",
          ownerRole: null,
          status: "in_progress",
          dueDate: new Date("2026-12-31T00:00:00.000Z"),
        },
        {
          id: "d",
          title: "Done thing",
          ownerRole: null,
          status: "achieved",
          dueDate: new Date("2026-01-01T00:00:00.000Z"),
        },
        {
          id: "e",
          title: "No date",
          ownerRole: null,
          status: "planned",
          dueDate: null,
        },
      ],
      now,
    );
    expect(items.map((i) => i.status)).toEqual(["overdue", "due", "upcoming"]);
    expect(items.map((i) => i.id)).toEqual(["obj-a", "obj-b", "obj-c"]);
    expect(items[0].type).toBe("objective_target");
    expect(items[0].title).toContain("Reduce phishing");
  });
});
