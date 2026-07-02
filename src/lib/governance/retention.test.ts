import { describe, it, expect } from "vitest";
import {
  eraseByDate,
  dueState,
  summarizeRetention,
  deriveSubjectState,
  matchPolicyForStore,
  type PolicyLike,
} from "./retention";

const at = (iso: string) => new Date(iso + "T00:00:00.000Z");

describe("eraseByDate", () => {
  it("adds the period to the anchor", () => {
    expect(eraseByDate(at("2026-01-01"), 30)).toEqual(at("2026-01-31"));
  });
  it("returns null without an anchor", () => {
    expect(eraseByDate(null, 30)).toBeNull();
    expect(eraseByDate(undefined, 30)).toBeNull();
  });
  it("returns null for a missing or invalid period", () => {
    expect(eraseByDate(at("2026-01-01"), null)).toBeNull();
    expect(eraseByDate(at("2026-01-01"), -1)).toBeNull();
    expect(eraseByDate(at("2026-01-01"), NaN)).toBeNull();
  });
  it("supports a zero-day period (erase immediately)", () => {
    expect(eraseByDate(at("2026-01-01"), 0)).toEqual(at("2026-01-01"));
  });
});

describe("dueState", () => {
  const now = at("2026-06-01");
  it("flags overdue when erase-by has passed", () => {
    expect(dueState(at("2026-05-01"), now)).toBe("overdue");
  });
  it("flags due_soon within the window (default 30d)", () => {
    expect(dueState(at("2026-06-20"), now)).toBe("due_soon");
    expect(dueState(at("2026-07-01"), now)).toBe("due_soon"); // exactly 30d
  });
  it("is ok beyond the window", () => {
    expect(dueState(at("2026-08-01"), now)).toBe("ok");
  });
  it("returns none when there is no erase-by date", () => {
    expect(dueState(null, now)).toBe("none");
  });
  it("legal hold overrides everything (even overdue)", () => {
    expect(dueState(at("2025-01-01"), now, { onHold: true })).toBe("hold");
    expect(dueState(null, now, { onHold: true })).toBe("hold");
  });
  it("respects a custom soonDays window", () => {
    expect(dueState(at("2026-06-20"), now, { soonDays: 7 })).toBe("ok");
  });
});

describe("summarizeRetention", () => {
  it("buckets a mixed worklist", () => {
    const now = at("2026-06-01");
    const s = summarizeRetention(
      [
        { eraseBy: at("2026-05-01") }, // overdue
        { eraseBy: at("2026-06-10") }, // due_soon
        { eraseBy: at("2027-01-01") }, // ok
        { eraseBy: at("2025-01-01"), onHold: true }, // hold (not overdue)
        { eraseBy: null }, // untracked
      ],
      now,
    );
    expect(s).toEqual({
      total: 5,
      overdue: 1,
      dueSoon: 1,
      ok: 1,
      onHold: 1,
      untracked: 1,
    });
  });
});

describe("deriveSubjectState", () => {
  const base = at("2026-01-01");

  it("returns the base anchor and no flags with no actions", () => {
    expect(deriveSubjectState([], base)).toEqual({
      onHold: false,
      erased: false,
      anchor: base,
    });
  });

  it("hold then release clears the hold (latest wins)", () => {
    expect(
      deriveSubjectState(
        [
          { action: "hold", at: at("2026-02-01") },
          { action: "release", at: at("2026-03-01") },
        ],
        base,
      ).onHold,
    ).toBe(false);
  });

  it("release then hold keeps the hold (latest wins)", () => {
    expect(
      deriveSubjectState(
        [
          { action: "release", at: at("2026-02-01") },
          { action: "hold", at: at("2026-03-01") },
        ],
        base,
      ).onHold,
    ).toBe(true);
  });

  it("is order-independent (sorts by timestamp)", () => {
    expect(
      deriveSubjectState(
        [
          { action: "hold", at: at("2026-03-01") },
          { action: "release", at: at("2026-02-01") },
        ],
        base,
      ).onHold,
    ).toBe(true);
  });

  it("extend re-anchors the erase-by clock forward", () => {
    expect(
      deriveSubjectState([{ action: "extend", at: at("2026-06-01") }], base)
        .anchor,
    ).toEqual(at("2026-06-01"));
  });

  it("never re-anchors earlier than the base", () => {
    expect(
      deriveSubjectState([{ action: "extend", at: at("2025-01-01") }], base)
        .anchor,
    ).toEqual(base);
  });

  it("a terminal erase marks the subject erased", () => {
    expect(
      deriveSubjectState([{ action: "erase", at: at("2026-05-01") }], base)
        .erased,
    ).toBe(true);
  });

  it("an extend after an erase reopens tracking", () => {
    const s = deriveSubjectState(
      [
        { action: "erase", at: at("2026-05-01") },
        { action: "extend", at: at("2026-06-01") },
      ],
      base,
    );
    expect(s.erased).toBe(false);
    expect(s.anchor).toEqual(at("2026-06-01"));
  });

  it("a hold does not change erased state", () => {
    const s = deriveSubjectState(
      [
        { action: "erase", at: at("2026-05-01") },
        { action: "hold", at: at("2026-06-01") },
      ],
      base,
    );
    expect(s.erased).toBe(true);
    expect(s.onHold).toBe(true);
  });
});

describe("matchPolicyForStore", () => {
  const p = (over: Partial<PolicyLike>): PolicyLike => ({
    id: "p",
    name: "P",
    scope: "category",
    targetRef: null,
    periodDays: 365,
    legalHold: false,
    ...over,
  });
  const store = { id: "store-1", categories: ["marketing", "support"] };

  it("prefers a store-scoped policy over category and org-wide", () => {
    const policies = [
      p({ id: "orgwide", targetRef: null }),
      p({ id: "cat", scope: "category", targetRef: "marketing" }),
      p({ id: "store", scope: "store", targetRef: "store-1" }),
    ];
    expect(matchPolicyForStore(store, policies)?.id).toBe("store");
  });

  it("falls back to a category-scoped policy matching a store category", () => {
    const policies = [
      p({ id: "orgwide", targetRef: null }),
      p({ id: "cat", scope: "category", targetRef: "support" }),
      p({ id: "other", scope: "store", targetRef: "store-9" }),
    ];
    expect(matchPolicyForStore(store, policies)?.id).toBe("cat");
  });

  it("falls back to an org-wide default (null targetRef)", () => {
    const policies = [
      p({ id: "orgwide", targetRef: null }),
      p({ id: "cat", scope: "category", targetRef: "finance" }),
    ];
    expect(matchPolicyForStore(store, policies)?.id).toBe("orgwide");
  });

  it("returns null when nothing applies", () => {
    const policies = [
      p({ id: "cat", scope: "category", targetRef: "finance" }),
      p({ id: "store", scope: "store", targetRef: "store-9" }),
    ];
    expect(matchPolicyForStore(store, policies)).toBeNull();
  });

  it("respects caller order for ties (first match wins)", () => {
    const policies = [
      p({ id: "cat-a", scope: "category", targetRef: "marketing" }),
      p({ id: "cat-b", scope: "category", targetRef: "support" }),
    ];
    expect(matchPolicyForStore(store, policies)?.id).toBe("cat-a");
  });

  it("ignores a store-scoped policy left without a target (not org-wide)", () => {
    // A store policy that names no store must not blanket every store with its
    // period / legal hold via the org-wide fallback.
    const policies = [p({ id: "storeblank", scope: "store", targetRef: null })];
    expect(matchPolicyForStore(store, policies)).toBeNull();
  });

  it("a category policy with a null target is still the org-wide default", () => {
    const policies = [p({ id: "orgwide", scope: "category", targetRef: null })];
    expect(matchPolicyForStore(store, policies)?.id).toBe("orgwide");
  });
});
