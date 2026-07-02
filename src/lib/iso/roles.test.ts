import { describe, it, expect } from "vitest";
import {
  rolesRollup,
  roleReviewOverdue,
  roleReviewItems,
  activeRoleTitles,
  type RoleLite,
} from "./roles";

const NOW = new Date("2026-06-19T00:00:00.000Z");
const past = new Date("2026-01-01T00:00:00.000Z");
const future = new Date("2026-12-01T00:00:00.000Z");

const rows: RoleLite[] = [
  // active, assigned, ensures conformance, authority, review overdue
  {
    status: "active",
    assignee: "A. Singh",
    authority: "Approve the SoA and risk acceptance",
    ensuresConformance: true,
    reportsPerformance: false,
    nextReviewDate: past,
  },
  // active, assigned, reports performance, no authority, review upcoming
  {
    status: "active",
    assignee: "R. Bose",
    authority: null,
    ensuresConformance: false,
    reportsPerformance: true,
    nextReviewDate: future,
  },
  // active, UNASSIGNED (vacancy gap) — would-be conformance but no person
  {
    status: "active",
    assignee: null,
    authority: null,
    ensuresConformance: true,
    reportsPerformance: false,
    nextReviewDate: null,
  },
  // explicitly vacant → excluded from active
  {
    status: "vacant",
    assignee: null,
    authority: null,
    ensuresConformance: false,
    reportsPerformance: false,
    nextReviewDate: null,
  },
];

describe("rolesRollup", () => {
  it("rolls up active roles, assignment, authority and mandatory 5.3 duties", () => {
    const r = rolesRollup(rows, NOW);
    expect(r.total).toBe(4);
    expect(r.active).toBe(3); // vacant excluded
    expect(r.assigned).toBe(2);
    expect(r.unassigned).toBe(1);
    expect(r.vacant).toBe(1);
    expect(r.withAuthority).toBe(1);
    expect(r.overdueReviews).toBe(1);
    expect(r.conformanceAssigned).toBe(true); // role A holds it + assigned
    expect(r.performanceAssigned).toBe(true); // role B holds it + assigned
    expect(r.mandatoryCovered).toBe(true);
    expect(r.assignedPct).toBe(67); // 2/3
    expect(r.hasRegister).toBe(true);
  });

  it("mandatory duty does not count when the role is unassigned", () => {
    const r = rolesRollup(
      [
        {
          status: "active",
          assignee: null, // nobody holds it
          authority: null,
          ensuresConformance: true,
          reportsPerformance: true,
          nextReviewDate: null,
        },
      ],
      NOW,
    );
    expect(r.conformanceAssigned).toBe(false);
    expect(r.performanceAssigned).toBe(false);
    expect(r.mandatoryCovered).toBe(false);
  });

  it("empty register → zeros, not covered, no NaN", () => {
    const r = rolesRollup([], NOW);
    expect(r).toMatchObject({
      total: 0,
      active: 0,
      assigned: 0,
      assignedPct: 0,
      mandatoryCovered: false,
      hasRegister: false,
    });
  });
});

describe("roleReviewOverdue", () => {
  it("true only for a past date", () => {
    expect(roleReviewOverdue(past, NOW)).toBe(true);
    expect(roleReviewOverdue(future, NOW)).toBe(false);
    expect(roleReviewOverdue(null, NOW)).toBe(false);
  });
});

describe("roleReviewItems", () => {
  it("emits calendar items for active dated roles with derived status", () => {
    const items = roleReviewItems(
      [
        {
          id: "a",
          roleTitle: "CISO",
          assignee: "A. Singh",
          status: "active",
          nextReviewDate: past,
        },
        {
          id: "b",
          roleTitle: "ISMS Manager",
          assignee: null,
          status: "active",
          nextReviewDate: future,
        },
        {
          id: "c",
          roleTitle: "Old role",
          assignee: null,
          status: "retired",
          nextReviewDate: past,
        },
        {
          id: "d",
          roleTitle: "No date",
          assignee: null,
          status: "active",
          nextReviewDate: null,
        },
      ],
      NOW,
    );
    expect(items).toHaveLength(2); // retired + no-date skipped
    expect(items[0]).toMatchObject({
      id: "role-a",
      type: "role_review",
      status: "overdue",
    });
    expect(items[1].status).toBe("upcoming");
  });
});

describe("activeRoleTitles", () => {
  it("returns trimmed titles of active roles only", () => {
    expect(
      activeRoleTitles([
        { roleTitle: " CISO ", status: "active" },
        { roleTitle: "Risk Owner", status: "vacant" },
        { roleTitle: "Old", status: "retired" },
      ]),
    ).toEqual(["CISO"]);
  });
});
