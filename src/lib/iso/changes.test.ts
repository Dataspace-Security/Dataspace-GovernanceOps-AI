import { describe, it, expect } from "vitest";
import {
  changeRollup,
  isOpenChange,
  changeDueItems,
  type ChangeLite,
} from "@/lib/iso/changes";

const NOW = new Date("2026-06-16T00:00:00.000Z");
const daysFrom = (n: number) => new Date(NOW.getTime() + n * 86400000);

const row = (over: Partial<ChangeLite> = {}): ChangeLite => ({
  status: "proposed",
  impact: null,
  ...over,
});

describe("isOpenChange", () => {
  it("is open unless implemented or rejected", () => {
    expect(isOpenChange("proposed")).toBe(true);
    expect(isOpenChange("approved")).toBe(true);
    expect(isOpenChange("implemented")).toBe(false);
    expect(isOpenChange("rejected")).toBe(false);
  });
});

describe("changeRollup", () => {
  it("zeroes an empty log", () => {
    const r = changeRollup([]);
    expect(r).toMatchObject({
      total: 0,
      active: 0,
      assessedPct: 0,
      hasLog: false,
    });
  });

  it("partitions lifecycle and computes assessedPct over active changes", () => {
    const r = changeRollup([
      row({ status: "proposed", impact: "Risk reassessment needed" }),
      row({ status: "approved", impact: "  " }), // blank impact → not counted
      row({ status: "implemented", impact: "Done; controls updated" }),
      row({ status: "rejected", impact: "n/a" }), // excluded from active
    ]);
    expect(r.total).toBe(4);
    expect(r.active).toBe(3); // rejected excluded
    expect(r.open).toBe(2); // proposed + approved
    expect(r.implemented).toBe(1);
    expect(r.rejected).toBe(1);
    expect(r.withImpact).toBe(2); // blank not counted
    expect(r.assessedPct).toBe(67); // 2/3
    expect(r.hasLog).toBe(true);
  });
});

describe("changeDueItems", () => {
  it("classifies open dated changes and skips closed / undated", () => {
    const items = changeDueItems(
      [
        {
          id: "a",
          title: "M365 migration",
          ownerRole: "IT",
          status: "approved",
          targetDate: daysFrom(-2),
        },
        {
          id: "b",
          title: "New DC region",
          ownerRole: null,
          status: "proposed",
          targetDate: daysFrom(10),
        },
        {
          id: "c",
          title: "Done thing",
          ownerRole: null,
          status: "implemented",
          targetDate: daysFrom(-1),
        },
        {
          id: "d",
          title: "No date",
          ownerRole: null,
          status: "proposed",
          targetDate: null,
        },
      ],
      NOW,
    );
    expect(items).toHaveLength(2);
    expect(items.map((i) => i.status)).toEqual(["overdue", "due"]);
    expect(items[0]).toMatchObject({ id: "change-a", type: "change_due" });
    expect(items[0].title).toContain("M365 migration");
  });
});
