import { describe, it, expect } from "vitest";
import {
  partiesRollup,
  partyReviewOverdue,
  partyReviewItems,
  type PartyLite,
} from "@/lib/iso/parties";

const NOW = new Date("2026-06-16T00:00:00.000Z");
const daysFrom = (n: number) => new Date(NOW.getTime() + n * 86400000);

function row(over: Partial<PartyLite> = {}): PartyLite {
  return {
    status: "active",
    influence: "medium",
    howAddressed: null,
    nextReviewDate: null,
    ...over,
  };
}

describe("partyReviewOverdue", () => {
  it("is false with no review date, true once past", () => {
    expect(partyReviewOverdue(null, NOW)).toBe(false);
    expect(partyReviewOverdue(daysFrom(-1), NOW)).toBe(true);
    expect(partyReviewOverdue(daysFrom(1), NOW)).toBe(false);
  });
});

describe("partiesRollup", () => {
  it("zeroes an empty register", () => {
    const r = partiesRollup([], NOW);
    expect(r).toMatchObject({
      total: 0,
      active: 0,
      addressedPct: 0,
      hasRegister: false,
    });
  });

  it("counts only active parties and computes addressedPct", () => {
    const r = partiesRollup(
      [
        row({ howAddressed: "Scope + SLA" }),
        row({ howAddressed: "  " }), // blank → not addressed
        row({ status: "retired", howAddressed: "x" }), // ignored
        row({ influence: "high", howAddressed: "DPA" }),
      ],
      NOW,
    );
    expect(r.total).toBe(4);
    expect(r.active).toBe(3);
    expect(r.addressed).toBe(2);
    expect(r.unaddressed).toBe(1);
    expect(r.highInfluence).toBe(1);
    expect(r.addressedPct).toBe(67); // 2/3
    expect(r.hasRegister).toBe(true);
  });

  it("counts overdue reviews only for active parties", () => {
    const r = partiesRollup(
      [
        row({ nextReviewDate: daysFrom(-3) }),
        row({ status: "retired", nextReviewDate: daysFrom(-9) }), // ignored
        row({ nextReviewDate: daysFrom(20) }),
      ],
      NOW,
    );
    expect(r.overdueReviews).toBe(1);
  });
});

describe("partyReviewItems", () => {
  it("classifies active dated parties and skips the rest", () => {
    const items = partyReviewItems(
      [
        {
          id: "a",
          name: "SEBI",
          ownerRole: "CISO",
          status: "active",
          nextReviewDate: daysFrom(-1),
        },
        {
          id: "b",
          name: "Customers",
          ownerRole: null,
          status: "active",
          nextReviewDate: daysFrom(15),
        },
        {
          id: "c",
          name: "Old vendor",
          ownerRole: null,
          status: "retired",
          nextReviewDate: daysFrom(-5),
        },
        {
          id: "d",
          name: "No date",
          ownerRole: null,
          status: "active",
          nextReviewDate: null,
        },
      ],
      NOW,
    );
    expect(items).toHaveLength(2);
    expect(items.map((i) => i.status)).toEqual(["overdue", "due"]);
    expect(items[0]).toMatchObject({ id: "party-a", type: "party_review" });
    expect(items[0].title).toContain("SEBI");
  });
});
