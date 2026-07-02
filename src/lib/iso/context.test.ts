import { describe, it, expect } from "vitest";
import {
  contextRollup,
  contextReviewOverdue,
  contextReviewItems,
  liveContextTitles,
  type ContextLite,
} from "./context";

const NOW = new Date("2026-06-18T00:00:00.000Z");
const past = new Date("2026-01-01T00:00:00.000Z");
const future = new Date("2026-12-01T00:00:00.000Z");

const rows: ContextLite[] = [
  // live internal threat, addressed, review overdue
  {
    context: "internal",
    nature: "threat",
    status: "active",
    implication: "Legacy systems raise breach likelihood",
    nextReviewDate: past,
  },
  // live external opportunity, not addressed, review upcoming
  {
    context: "external",
    nature: "opportunity",
    status: "monitoring",
    implication: null,
    nextReviewDate: future,
  },
  // live external both (threat+opportunity), addressed, no review date
  {
    context: "external",
    nature: "both",
    status: "active",
    implication: "New DPDP Act drives demand and obligations",
    nextReviewDate: null,
  },
  // closed → excluded everywhere
  {
    context: "internal",
    nature: "threat",
    status: "closed",
    implication: "resolved",
    nextReviewDate: past,
  },
];

describe("contextRollup", () => {
  it("rolls up live issues by context, nature, addressed and overdue", () => {
    const r = contextRollup(rows, NOW);
    expect(r.total).toBe(4);
    expect(r.live).toBe(3); // closed excluded
    expect(r.internal).toBe(1);
    expect(r.external).toBe(2);
    expect(r.threats).toBe(2); // threat + both
    expect(r.opportunities).toBe(2); // opportunity + both
    expect(r.addressed).toBe(2);
    expect(r.unaddressed).toBe(1);
    expect(r.overdueReviews).toBe(1);
    expect(r.addressedPct).toBe(67); // 2/3
    expect(r.hasRegister).toBe(true);
    expect(r.balanced).toBe(true); // has internal AND external
  });

  it("empty register → zeros, not balanced, no NaN", () => {
    const r = contextRollup([], NOW);
    expect(r).toMatchObject({
      total: 0,
      live: 0,
      addressed: 0,
      addressedPct: 0,
      hasRegister: false,
      balanced: false,
    });
  });

  it("not balanced when only one side present", () => {
    const r = contextRollup(
      [
        {
          context: "external",
          nature: "threat",
          status: "active",
          implication: "x",
          nextReviewDate: null,
        },
      ],
      NOW,
    );
    expect(r.balanced).toBe(false);
    expect(r.external).toBe(1);
    expect(r.internal).toBe(0);
  });
});

describe("contextReviewOverdue", () => {
  it("true only for a past date", () => {
    expect(contextReviewOverdue(past, NOW)).toBe(true);
    expect(contextReviewOverdue(future, NOW)).toBe(false);
    expect(contextReviewOverdue(null, NOW)).toBe(false);
  });
});

describe("contextReviewItems", () => {
  it("emits calendar items for live dated issues with derived status", () => {
    const items = contextReviewItems(
      [
        {
          id: "a",
          title: "Cloud migration",
          ownerRole: "CISO",
          status: "active",
          nextReviewDate: past,
        },
        {
          id: "b",
          title: "Talent market",
          ownerRole: null,
          status: "monitoring",
          nextReviewDate: future,
        },
        {
          id: "c",
          title: "Closed one",
          ownerRole: null,
          status: "closed",
          nextReviewDate: past,
        },
        {
          id: "d",
          title: "No date",
          ownerRole: null,
          status: "active",
          nextReviewDate: null,
        },
      ],
      NOW,
    );
    expect(items).toHaveLength(2); // closed + no-date skipped
    expect(items[0]).toMatchObject({
      id: "context-a",
      type: "context_review",
      status: "overdue",
    });
    expect(items[1].status).toBe("upcoming");
  });
});

describe("liveContextTitles", () => {
  it("returns trimmed titles of live issues only", () => {
    expect(
      liveContextTitles([
        { title: " Cloud migration ", status: "active" },
        { title: "Talent", status: "monitoring" },
        { title: "Done", status: "closed" },
      ]),
    ).toEqual(["Cloud migration", "Talent"]);
  });
});
