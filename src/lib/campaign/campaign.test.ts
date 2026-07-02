import { describe, it, expect } from "vitest";
import { resolveCohort } from "./cohort";
import { isOverdue, recipientRollup, responseRate } from "./status";

const members = [
  { vendorId: "a", region: "North", dpaState: "missing" },
  { vendorId: "b", region: "North", dpaState: "active" },
  { vendorId: "c", region: "South", dpaState: "expired" },
];

describe("resolveCohort", () => {
  it("returns all when no filter", () => {
    expect(resolveCohort(members, {})).toEqual(["a", "b", "c"]);
  });
  it("filters by region", () => {
    expect(resolveCohort(members, { region: "North" })).toEqual(["a", "b"]);
  });
  it("filters by dpa state", () => {
    expect(
      resolveCohort(members, { dpaStates: ["missing", "expired"] }),
    ).toEqual(["a", "c"]);
  });
  it("combines region + dpa state", () => {
    expect(
      resolveCohort(members, { region: "North", dpaStates: ["missing"] }),
    ).toEqual(["a"]);
  });
  it("treats empty dpaStates as any", () => {
    expect(resolveCohort(members, { dpaStates: [] }).length).toBe(3);
  });
});

describe("isOverdue", () => {
  const now = new Date("2026-06-14T00:00:00Z");
  it("is overdue when unsubmitted and past due", () => {
    expect(
      isOverdue(
        { status: "sent", submittedAt: null },
        new Date("2026-06-01"),
        now,
      ),
    ).toBe(true);
  });
  it("is not overdue when submitted", () => {
    expect(
      isOverdue(
        { status: "submitted", submittedAt: new Date("2026-06-02") },
        new Date("2026-06-01"),
        now,
      ),
    ).toBe(false);
  });
  it("is not overdue before the due date", () => {
    expect(
      isOverdue(
        { status: "sent", submittedAt: null },
        new Date("2026-07-01"),
        now,
      ),
    ).toBe(false);
  });
  it("is not overdue with no due date", () => {
    expect(isOverdue({ status: "sent", submittedAt: null }, null, now)).toBe(
      false,
    );
  });
});

describe("recipientRollup + responseRate", () => {
  const rows = [
    { status: "submitted" as const },
    { status: "submitted" as const },
    { status: "sent" as const },
    { status: "overdue" as const },
  ];
  it("counts by status", () => {
    expect(recipientRollup(rows)).toEqual({
      sent: 1,
      opened: 0,
      submitted: 2,
      overdue: 1,
    });
  });
  it("computes response rate", () => {
    expect(responseRate(rows)).toBe(50);
    expect(responseRate([])).toBe(0);
  });
});
