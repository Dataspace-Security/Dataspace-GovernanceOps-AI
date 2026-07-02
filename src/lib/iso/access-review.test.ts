import { describe, it, expect } from "vitest";
import {
  accessReviewRollup,
  accessReviewDueItems,
  accessReviewOverdue,
  type AccessReviewLite,
} from "./access-review";

const NOW = new Date("2026-06-19T00:00:00Z");
const past = new Date("2026-06-01T00:00:00Z");
const future = new Date("2026-12-01T00:00:00Z");

function row(over: Partial<AccessReviewLite> = {}): AccessReviewLite {
  return {
    status: "planned",
    dueDate: null,
    entriesReviewed: null,
    accessRevoked: null,
    ...over,
  };
}

describe("accessReviewOverdue", () => {
  it("flags an open campaign past its due date", () => {
    expect(accessReviewOverdue(past, "in_progress", NOW)).toBe(true);
  });
  it("is not overdue when completed", () => {
    expect(accessReviewOverdue(past, "completed", NOW)).toBe(false);
  });
  it("is not overdue when due in the future", () => {
    expect(accessReviewOverdue(future, "planned", NOW)).toBe(false);
  });
});

describe("accessReviewRollup", () => {
  it("summarises completion, overdue and the 5.18 outcome totals", () => {
    const r = accessReviewRollup(
      [
        row({ status: "completed", entriesReviewed: 40, accessRevoked: 5 }),
        row({ status: "in_progress", dueDate: past, entriesReviewed: 10 }), // open + overdue
        row({ status: "planned", dueDate: future }), // open, not overdue
        row({ status: "cancelled" }), // excluded from pursued
      ],
      NOW,
    );
    expect(r.total).toBe(4);
    expect(r.completed).toBe(1);
    expect(r.open).toBe(2);
    expect(r.inProgress).toBe(1);
    expect(r.overdue).toBe(1);
    expect(r.entriesReviewed).toBe(50);
    expect(r.accessRevoked).toBe(5);
    // pursued = completed 1 + open 2 = 3; completed 1 → 33%
    expect(r.completedPct).toBe(33);
    expect(r.hasRegister).toBe(true);
  });

  it("reports 100% complete and no register when empty", () => {
    const r = accessReviewRollup([], NOW);
    expect(r.completedPct).toBe(100);
    expect(r.hasRegister).toBe(false);
  });
});

describe("accessReviewDueItems", () => {
  it("emits open dated campaigns, classified, skipping completed/cancelled", () => {
    const items = accessReviewDueItems(
      [
        {
          id: "a",
          name: "Q2 Production AWS",
          reviewerRole: "Platform lead",
          status: "in_progress",
          dueDate: past, // overdue
        },
        {
          id: "b",
          name: "Finance SharePoint",
          reviewerRole: null,
          status: "completed", // excluded
          dueDate: past,
        },
        {
          id: "c",
          name: "VPN groups",
          reviewerRole: null,
          status: "planned",
          dueDate: future, // upcoming
        },
      ],
      NOW,
    );
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({
      id: "acc-a",
      type: "access_review",
      title: "Access review due: Q2 Production AWS",
      ownerRole: "Platform lead",
      status: "overdue",
    });
    expect(items[1].status).toBe("upcoming");
  });
});
