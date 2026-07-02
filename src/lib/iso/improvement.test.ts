import { describe, it, expect } from "vitest";
import {
  improvementRollup,
  improvementOverdue,
  improvementDueItems,
  type ImprovementLite,
} from "./improvement";

const NOW = new Date("2026-06-19T00:00:00.000Z");
const past = new Date("2026-01-01T00:00:00.000Z");
const future = new Date("2026-12-01T00:00:00.000Z");

const rows: ImprovementLite[] = [
  // open, high priority, overdue
  { status: "proposed", priority: "high", targetDate: past },
  // in progress, medium, on track
  { status: "in_progress", priority: "medium", targetDate: future },
  // implemented
  { status: "implemented", priority: "low", targetDate: past },
  // rejected (excluded from "pursued")
  { status: "rejected", priority: "high", targetDate: past },
];

describe("improvementRollup", () => {
  it("rolls up open/implemented/rejected, overdue and implemented%", () => {
    const r = improvementRollup(rows, NOW);
    expect(r.total).toBe(4);
    expect(r.open).toBe(2); // proposed + in_progress
    expect(r.inProgress).toBe(1);
    expect(r.implemented).toBe(1);
    expect(r.rejected).toBe(1);
    expect(r.overdue).toBe(1); // the proposed/high one past target
    expect(r.highPriorityOpen).toBe(1); // rejected high one excluded
    expect(r.implementedPct).toBe(33); // 1 implemented of 3 pursued (4-1 rejected)
    expect(r.hasRegister).toBe(true);
  });

  it("empty → zeros, no NaN", () => {
    expect(improvementRollup([], NOW)).toMatchObject({
      total: 0,
      open: 0,
      implementedPct: 0,
      hasRegister: false,
    });
  });
});

describe("improvementOverdue", () => {
  it("true only for open + past target", () => {
    expect(improvementOverdue(past, "proposed", NOW)).toBe(true);
    expect(improvementOverdue(future, "proposed", NOW)).toBe(false);
    expect(improvementOverdue(past, "implemented", NOW)).toBe(false); // not open
    expect(improvementOverdue(null, "proposed", NOW)).toBe(false);
  });
});

describe("improvementDueItems", () => {
  it("emits calendar items for open dated opportunities", () => {
    const items = improvementDueItems(
      [
        {
          id: "a",
          title: "MFA everywhere",
          ownerRole: "CISO",
          status: "approved",
          targetDate: past,
        },
        {
          id: "b",
          title: "Vault rollout",
          ownerRole: null,
          status: "in_progress",
          targetDate: future,
        },
        {
          id: "c",
          title: "Done one",
          ownerRole: null,
          status: "implemented",
          targetDate: past,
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
    expect(items).toHaveLength(2); // implemented + no-date skipped
    expect(items[0]).toMatchObject({
      id: "improvement-a",
      type: "improvement_due",
      status: "overdue",
    });
    expect(items[1].status).toBe("upcoming");
  });
});
