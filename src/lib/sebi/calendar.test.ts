import { describe, it, expect } from "vitest";
import {
  projectDueDates,
  buildCalendar,
  groupByMonth,
  deadlineEntries,
  mergeEntries,
  type CalendarInput,
  type DiscreteDeadline,
} from "./calendar";

const NOW = new Date("2026-06-10T00:00:00Z");
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000);
const horizon12 = () => {
  const h = new Date(NOW);
  h.setMonth(h.getMonth() + 12);
  return h;
};

describe("SEBI compliance calendar", () => {
  it("projects nothing for non-scheduled cadences", () => {
    expect(projectDueDates("continuous", null, NOW, horizon12())).toEqual([]);
    expect(projectDueDates("event_driven", null, NOW, horizon12())).toEqual([]);
  });

  it("not-started scheduled obligation is due at/after now", () => {
    const dates = projectDueDates("annual", null, NOW, horizon12());
    expect(dates.length).toBeGreaterThanOrEqual(1);
    expect(dates[0].getTime()).toBe(NOW.getTime()); // first occurrence = today
    for (const d of dates) {
      expect(d.getTime()).toBeGreaterThanOrEqual(NOW.getTime());
    }
  });

  it("rolls past-due occurrences forward to the next future date", () => {
    // quarterly completed 30 days ago → next due in 61 days (within now+1y)
    const dates = projectDueDates("quarterly", daysAgo(30), NOW, horizon12());
    expect(dates[0].getTime()).toBeGreaterThan(NOW.getTime());
    // every projected date is in the future and within horizon
    for (const d of dates) {
      expect(d.getTime()).toBeGreaterThanOrEqual(NOW.getTime());
      expect(d.getTime()).toBeLessThanOrEqual(horizon12().getTime());
    }
    // quarterly over 12 months ≈ 4 occurrences
    expect(dates.length).toBeGreaterThanOrEqual(3);
    expect(dates.length).toBeLessThanOrEqual(4);
  });

  it("builds a date-sorted calendar and groups by month", () => {
    const rows: CalendarInput[] = [
      {
        key: "annual_a",
        title: "Annual A",
        cadence: "annual",
        standardCodes: ["GV.PO.S1"],
        owner: "CISO",
        lastCompletedAt: daysAgo(10),
      },
      {
        key: "quarterly_b",
        title: "Quarterly B",
        cadence: "quarterly",
        standardCodes: ["PR.MA.S3"],
        owner: "IT Ops",
        lastCompletedAt: null,
      },
      {
        key: "cont_c",
        title: "Continuous C",
        cadence: "continuous",
        standardCodes: ["DE.DP.S4"],
        owner: "SOC",
        lastCompletedAt: null,
      },
    ];
    const cal = buildCalendar(rows, NOW, 12);
    // continuous contributes nothing
    expect(cal.every((e) => e.key !== "cont_c")).toBe(true);
    // sorted ascending
    for (let i = 1; i < cal.length; i++) {
      expect(cal[i].dueAt.getTime()).toBeGreaterThanOrEqual(
        cal[i - 1].dueAt.getTime(),
      );
    }
    const months = groupByMonth(cal);
    // month keys are sorted and well-formed
    for (let i = 1; i < months.length; i++) {
      expect(months[i].monthKey > months[i - 1].monthKey).toBe(true);
    }
    expect(months[0].label).toMatch(/\d{4}$/);
  });

  it("keeps only future, in-horizon one-off deadlines and merges them in", () => {
    const deadlines: DiscreteDeadline[] = [
      {
        key: "v1",
        title: "FY26 H1 VAPT",
        source: "VAPT report",
        owner: "CISO",
        dueAt: daysAgo(-30), // 30 days out → kept
      },
      {
        key: "v1b",
        title: "FY26 H1 VAPT",
        source: "VAPT closure",
        owner: "CISO",
        dueAt: daysAgo(5), // past → dropped (lives in notifications)
      },
      {
        key: "v1c",
        title: "FY26 H1 VAPT",
        source: "VAPT revalidation",
        owner: "CISO",
        dueAt: new Date(horizon12().getTime() + 86_400_000), // beyond horizon → dropped
      },
    ];
    const entries = deadlineEntries(deadlines, NOW, 12);
    expect(entries.map((e) => e.source)).toEqual(["VAPT report"]);
    expect(entries[0].cadence).toBeUndefined();

    // merge with obligation occurrences → single date-sorted list.
    const obligations = buildCalendar(
      [
        {
          key: "annual_a",
          title: "Annual A",
          cadence: "annual",
          standardCodes: ["GV.PO.S1"],
          owner: "CISO",
          lastCompletedAt: daysAgo(10),
        },
      ],
      NOW,
      12,
    );
    const merged = mergeEntries(obligations, entries);
    for (let i = 1; i < merged.length; i++) {
      expect(merged[i].dueAt.getTime()).toBeGreaterThanOrEqual(
        merged[i - 1].dueAt.getTime(),
      );
    }
  });
});
