import { describe, it, expect } from "vitest";
import {
  communicationRollup,
  communicationFreshness,
  communicationReviewItems,
  type CommunicationLite,
} from "./communication";

const NOW = new Date("2026-06-17T00:00:00.000Z");
const daysAgo = (n: number) =>
  new Date(NOW.getTime() - n * 24 * 60 * 60 * 1000);
const day = (s: string) => new Date(`${s}T00:00:00.000Z`);

describe("iso/communication freshness", () => {
  it("never when no communication logged", () => {
    expect(communicationFreshness(null, "monthly", NOW)).toBe("never");
  });
  it("periodic is current within cadence, overdue past it", () => {
    expect(communicationFreshness(daysAgo(10), "monthly", NOW)).toBe("current");
    expect(communicationFreshness(daysAgo(40), "monthly", NOW)).toBe("overdue");
  });
  it("no-fixed-clock cadences with a log are always current", () => {
    for (const c of ["continuous", "event_driven", "adhoc"]) {
      expect(communicationFreshness(daysAgo(9999), c, NOW)).toBe("current");
    }
  });
});

describe("iso/communication rollup", () => {
  it("an empty register has no plan", () => {
    const r = communicationRollup([], NOW);
    expect(r.total).toBe(0);
    expect(r.hasPlan).toBe(false);
    expect(r.currentPct).toBe(0);
  });

  it("counts direction reach, performed/overdue/never and current%", () => {
    const rows: CommunicationLite[] = [
      {
        status: "active",
        direction: "internal",
        cadence: "monthly",
        lastCommunicatedAt: daysAgo(5),
      }, // current
      {
        status: "active",
        direction: "external",
        cadence: "monthly",
        lastCommunicatedAt: daysAgo(40),
      }, // overdue
      {
        status: "active",
        direction: "both",
        cadence: "annual",
        lastCommunicatedAt: null,
      }, // never
      {
        status: "retired",
        direction: "internal",
        cadence: "weekly",
        lastCommunicatedAt: daysAgo(1),
      }, // ignored
    ];
    const r = communicationRollup(rows, NOW);
    expect(r.total).toBe(4);
    expect(r.active).toBe(3);
    expect(r.internal).toBe(2); // internal + both
    expect(r.external).toBe(2); // external + both
    expect(r.performed).toBe(2); // current + overdue (not the never)
    expect(r.overdue).toBe(1);
    expect(r.never).toBe(1);
    expect(r.currentPct).toBe(33); // 1 current of 3 active
    expect(r.hasPlan).toBe(true);
  });
});

describe("iso/communication calendar", () => {
  it("schedules next-due for active periodic logged rows; skips others", () => {
    const items = communicationReviewItems(
      [
        {
          id: "a",
          topic: "Security bulletin",
          ownerRole: "CISO",
          status: "active",
          cadence: "monthly",
          lastCommunicatedAt: day("2026-06-01"),
        }, // next due 2026-07-01 → upcoming
        {
          id: "b",
          topic: "Regulator briefing",
          ownerRole: null,
          status: "active",
          cadence: "monthly",
          lastCommunicatedAt: day("2026-01-01"),
        }, // long past → overdue
        {
          id: "c",
          topic: "Ad-hoc alert",
          ownerRole: null,
          status: "active",
          cadence: "event_driven",
          lastCommunicatedAt: day("2026-06-01"),
        }, // no fixed clock → skipped
        {
          id: "d",
          topic: "Retired notice",
          ownerRole: null,
          status: "retired",
          cadence: "monthly",
          lastCommunicatedAt: day("2026-06-01"),
        }, // retired → skipped
      ],
      NOW,
    );
    expect(items).toHaveLength(2);
    expect(items.map((i) => i.id)).toEqual(["comm-a", "comm-b"]);
    expect(items[0].type).toBe("communication_due");
    expect(items[1].status).toBe("overdue");
    expect(items[0].title).toContain("Security bulletin");
  });
});
