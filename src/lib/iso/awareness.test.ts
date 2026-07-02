import { describe, it, expect } from "vitest";
import {
  awarenessRollup,
  awarenessFreshness,
  completionPct,
  awarenessReviewItems,
  type AwarenessLite,
} from "./awareness";

const NOW = new Date("2026-06-17T00:00:00.000Z");
const daysAgo = (n: number) =>
  new Date(NOW.getTime() - n * 24 * 60 * 60 * 1000);
const day = (s: string) => new Date(`${s}T00:00:00.000Z`);

const base = {
  coversPolicy: false,
  coversContribution: false,
  coversImplications: false,
  audienceSize: null,
  completedCount: null,
};

describe("iso/awareness completion + freshness", () => {
  it("completionPct is null without a size, else clamped round", () => {
    expect(completionPct(5, null)).toBe(null);
    expect(completionPct(5, 0)).toBe(null);
    expect(completionPct(45, 50)).toBe(90);
    expect(completionPct(null, 50)).toBe(0);
    expect(completionPct(60, 50)).toBe(100); // clamped
  });
  it("freshness: never / current within cadence / overdue past it", () => {
    expect(awarenessFreshness(null, "annual", NOW)).toBe("never");
    expect(awarenessFreshness(daysAgo(100), "annual", NOW)).toBe("current");
    expect(awarenessFreshness(daysAgo(400), "annual", NOW)).toBe("overdue");
    // onboarding/adhoc have no fixed clock → always current once delivered
    expect(awarenessFreshness(daysAgo(9999), "onboarding", NOW)).toBe(
      "current",
    );
  });
});

describe("iso/awareness rollup", () => {
  it("an empty register has no programme", () => {
    const r = awarenessRollup([], NOW);
    expect(r.hasProgramme).toBe(false);
    expect(r.coversAllTopics).toBe(false);
    expect(r.avgCompletionPct).toBe(0);
  });

  it("aggregates coverage, delivery freshness and mean completion over active", () => {
    const rows: AwarenessLite[] = [
      {
        ...base,
        status: "active",
        cadence: "annual",
        coversPolicy: true,
        coversContribution: true,
        audienceSize: 100,
        completedCount: 80,
        lastDeliveredAt: daysAgo(30),
      }, // current, 80%
      {
        ...base,
        status: "active",
        cadence: "quarterly",
        coversImplications: true,
        audienceSize: 100,
        completedCount: 40,
        lastDeliveredAt: daysAgo(200),
      }, // overdue, 40%
      {
        ...base,
        status: "active",
        cadence: "annual",
        lastDeliveredAt: null,
      }, // never, no size
      {
        ...base,
        status: "retired",
        cadence: "annual",
        coversPolicy: true,
        lastDeliveredAt: daysAgo(1),
      }, // ignored
    ];
    const r = awarenessRollup(rows, NOW);
    expect(r.active).toBe(3);
    expect(r.delivered).toBe(2); // current + overdue (not the never)
    expect(r.overdue).toBe(1);
    expect(r.never).toBe(1);
    expect(r.coversPolicy).toBe(true);
    expect(r.coversContribution).toBe(true);
    expect(r.coversImplications).toBe(true);
    expect(r.coversAllTopics).toBe(true); // all three across active activities
    expect(r.avgCompletionPct).toBe(60); // mean of 80 and 40
    expect(r.hasProgramme).toBe(true);
  });

  it("coversAllTopics is false when a required topic is missing from active", () => {
    const r = awarenessRollup(
      [
        {
          ...base,
          status: "active",
          cadence: "annual",
          coversPolicy: true,
          coversContribution: true,
          lastDeliveredAt: daysAgo(10),
        },
      ],
      NOW,
    );
    expect(r.coversAllTopics).toBe(false); // no implications coverage
  });
});

describe("iso/awareness calendar", () => {
  it("schedules next-due for active periodic delivered rows; skips others", () => {
    const items = awarenessReviewItems(
      [
        {
          id: "a",
          topic: "Annual security training",
          ownerRole: "CISO",
          status: "active",
          cadence: "annual",
          lastDeliveredAt: day("2026-01-01"),
        }, // next due 2027-01-01 → upcoming
        {
          id: "b",
          topic: "Quarterly refresher",
          ownerRole: null,
          status: "active",
          cadence: "quarterly",
          lastDeliveredAt: day("2025-06-01"),
        }, // long past → overdue
        {
          id: "c",
          topic: "Onboarding induction",
          ownerRole: null,
          status: "active",
          cadence: "onboarding",
          lastDeliveredAt: day("2026-06-01"),
        }, // no fixed clock → skipped
        {
          id: "d",
          topic: "Retired",
          ownerRole: null,
          status: "retired",
          cadence: "annual",
          lastDeliveredAt: day("2026-01-01"),
        }, // retired → skipped
      ],
      NOW,
    );
    expect(items.map((i) => i.id)).toEqual(["aware-a", "aware-b"]);
    expect(items[0].type).toBe("awareness_due");
    expect(items[1].status).toBe("overdue");
    expect(items[0].title).toContain("Annual security training");
  });
});
