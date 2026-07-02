import { describe, it, expect } from "vitest";
import {
  continuityRollup,
  continuityTestItems,
  nextContinuityTestDue,
  isContinuityTestOverdue,
  type ContinuityRollupInput,
} from "./continuity";

const NOW = new Date("2026-06-19T00:00:00Z");

function plan(
  over: Partial<ContinuityRollupInput> = {},
): ContinuityRollupInput {
  return {
    planType: "ict_service",
    criticality: "medium",
    rtoHours: null,
    lastTestedAt: null,
    testCadence: "annual",
    status: "active",
    ...over,
  };
}

describe("nextContinuityTestDue", () => {
  it("is null when no cadence is set", () => {
    expect(nextContinuityTestDue(new Date(), "none", NOW)).toBeNull();
  });

  it("is due immediately when on a cadence but never tested", () => {
    expect(nextContinuityTestDue(null, "annual", NOW)?.getTime()).toBe(
      NOW.getTime(),
    );
  });

  it("adds the cadence months to the last test date", () => {
    const last = new Date("2026-01-15T00:00:00Z");
    expect(nextContinuityTestDue(last, "quarterly", NOW)).toEqual(
      new Date("2026-04-15T00:00:00Z"),
    );
  });
});

describe("isContinuityTestOverdue", () => {
  it("flags an active, never-tested plan on a cadence", () => {
    expect(isContinuityTestOverdue(plan(), NOW)).toBe(true);
  });

  it("ignores a draft plan (not yet in scope)", () => {
    expect(isContinuityTestOverdue(plan({ status: "draft" }), NOW)).toBe(false);
  });

  it("is not overdue when tested within the cadence window", () => {
    const last = new Date("2026-05-01T00:00:00Z");
    expect(
      isContinuityTestOverdue(
        plan({ testCadence: "annual", lastTestedAt: last }),
        NOW,
      ),
    ).toBe(false);
  });
});

describe("continuityRollup", () => {
  it("summarises active plans, test coverage, criticality and RTO", () => {
    const tested = new Date("2026-06-01T00:00:00Z");
    const r = continuityRollup(
      [
        plan({
          planType: "ict_service",
          criticality: "critical",
          rtoHours: 4,
          lastTestedAt: tested,
        }),
        plan({ planType: "business_process", criticality: "high" }), // untested → overdue
        plan({ planType: "site", criticality: "low", status: "retired" }), // excluded
        plan({ planType: "supplier", criticality: "medium", status: "draft" }), // excluded
      ],
      NOW,
    );
    expect(r.total).toBe(4);
    expect(r.active).toBe(2);
    expect(r.critical).toBe(2); // critical + high
    expect(r.tested).toBe(1);
    expect(r.untested).toBe(1);
    expect(r.testedPct).toBe(50);
    expect(r.overdueTests).toBe(1);
    expect(r.withRto).toBe(1);
    expect(r.hasRegister).toBe(true);
    expect(r.byType).toEqual([
      { type: "business_process", count: 1 },
      { type: "ict_service", count: 1 },
    ]);
  });

  it("reports 100% tested and no register when there are no active plans", () => {
    const r = continuityRollup([plan({ status: "retired" })], NOW);
    expect(r.active).toBe(0);
    expect(r.testedPct).toBe(100);
    expect(r.hasRegister).toBe(false);
  });
});

describe("continuityTestItems", () => {
  it("produces one calendar item per active plan on a cadence, classified", () => {
    const items = continuityTestItems(
      [
        {
          id: "a",
          name: "Core API",
          ownerRole: "Head of IT",
          status: "active",
          testCadence: "annual",
          lastTestedAt: new Date("2024-01-01T00:00:00Z"), // due 2025 → overdue
        },
        {
          id: "b",
          name: "Payroll",
          ownerRole: null,
          status: "active",
          testCadence: "none", // no schedule → skipped
          lastTestedAt: null,
        },
        {
          id: "c",
          name: "Retired DC",
          ownerRole: null,
          status: "retired", // excluded
          testCadence: "annual",
          lastTestedAt: null,
        },
      ],
      NOW,
    );
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      id: "bcp-a",
      type: "continuity_test",
      title: "Continuity test due: Core API",
      ownerRole: "Head of IT",
      status: "overdue",
    });
  });
});
