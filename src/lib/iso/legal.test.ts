import { describe, it, expect } from "vitest";
import {
  legalRollup,
  legalReviewOverdue,
  legalReviewItems,
  type LegalLite,
} from "@/lib/iso/legal";

const NOW = new Date("2026-06-16T00:00:00.000Z");
const daysFrom = (n: number) => new Date(NOW.getTime() + n * 86400000);

function row(over: Partial<LegalLite> = {}): LegalLite {
  return {
    requirementType: "statutory",
    status: "identified",
    howAddressed: null,
    nextReviewDate: null,
    ...over,
  };
}

describe("legalReviewOverdue", () => {
  it("is false when there is no review date", () => {
    expect(legalReviewOverdue(null, NOW)).toBe(false);
  });
  it("is true once the review date has passed", () => {
    expect(legalReviewOverdue(daysFrom(-1), NOW)).toBe(true);
    expect(legalReviewOverdue(daysFrom(1), NOW)).toBe(false);
  });
});

describe("legalRollup", () => {
  it("returns an empty, zeroed rollup with no rows", () => {
    const r = legalRollup([], NOW);
    expect(r.total).toBe(0);
    expect(r.addressedPct).toBe(0);
    expect(r.hasRegister).toBe(false);
  });

  it("counts addressed / gaps / approach and computes addressedPct", () => {
    const r = legalRollup(
      [
        row({ status: "addressed", howAddressed: "Encryption policy + DPA" }),
        row({ status: "addressed", howAddressed: "  " }), // blank approach
        row({ status: "gap" }),
        row({ status: "identified" }),
      ],
      NOW,
    );
    expect(r.total).toBe(4);
    expect(r.addressed).toBe(2);
    expect(r.gaps).toBe(1);
    expect(r.withApproach).toBe(1); // blank string does not count
    expect(r.addressedPct).toBe(50);
    expect(r.hasRegister).toBe(true);
  });

  it("tallies requirement types", () => {
    const r = legalRollup(
      [
        row({ requirementType: "statutory" }),
        row({ requirementType: "regulatory" }),
        row({ requirementType: "contractual" }),
        row({ requirementType: "other" }),
      ],
      NOW,
    );
    expect(r.statutory).toBe(1);
    expect(r.regulatory).toBe(1);
    expect(r.contractual).toBe(1);
  });

  it("counts overdue reviews against now", () => {
    const r = legalRollup(
      [
        row({ nextReviewDate: daysFrom(-5) }),
        row({ nextReviewDate: daysFrom(10) }),
        row({ nextReviewDate: null }),
      ],
      NOW,
    );
    expect(r.overdueReviews).toBe(1);
  });
});

describe("legalReviewItems", () => {
  it("skips rows without a review date and classifies the rest", () => {
    const items = legalReviewItems(
      [
        {
          id: "a",
          title: "DPDP Act",
          ownerRole: "DPO",
          nextReviewDate: daysFrom(-2),
        },
        {
          id: "b",
          title: "MSA — Acme",
          ownerRole: null,
          nextReviewDate: daysFrom(10),
        },
        {
          id: "c",
          title: "SEBI CSCRF",
          ownerRole: null,
          nextReviewDate: daysFrom(120),
        },
        { id: "d", title: "No date", ownerRole: null, nextReviewDate: null },
      ],
      NOW,
    );
    expect(items).toHaveLength(3);
    expect(items.map((i) => i.status)).toEqual(["overdue", "due", "upcoming"]);
    expect(items[0]).toMatchObject({ id: "legal-a", type: "legal_review" });
    expect(items[0].title).toContain("DPDP Act");
  });
});
