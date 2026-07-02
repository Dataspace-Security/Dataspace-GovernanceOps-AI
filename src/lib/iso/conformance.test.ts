import { describe, it, expect } from "vitest";
import {
  clauseConformance,
  clauseNumberFromCode,
  type ClauseItemLite,
} from "./conformance";

describe("iso/conformance", () => {
  it("parses the parent clause number from a control code", () => {
    expect(clauseNumberFromCode("ISO-CL.4.1")).toBe(4);
    expect(clauseNumberFromCode("ISO-CL.6.1.2")).toBe(6);
    expect(clauseNumberFromCode("ISO-CL.10.3")).toBe(10);
    expect(clauseNumberFromCode("ISO-A.5.1")).toBeNull(); // Annex A, not a clause
    expect(clauseNumberFromCode("ISO-CL.11.1")).toBeNull(); // out of 4..10 range
  });

  it("returns 0% for an empty / all-unanswered set", () => {
    const c = clauseConformance([]);
    expect(c.overallPct).toBe(0);
    expect(c.scored).toBe(0);
    expect(c.byClause).toHaveLength(0);
  });

  it("gives partial half credit and excludes na from the denominator", () => {
    const items: ClauseItemLite[] = [
      { clause: 4, status: "implemented", applicable: true },
      { clause: 4, status: "partial", applicable: true },
      { clause: 4, status: "not_implemented", applicable: true },
      { clause: 4, status: "na", applicable: true }, // excluded from scored
      { clause: 5, status: "implemented", applicable: true },
      { clause: 6, status: "not_implemented", applicable: false }, // inapplicable, skipped
    ];
    const c = clauseConformance(items);

    const cl4 = c.byClause.find((g) => g.clause === 4)!;
    expect(cl4.total).toBe(4);
    expect(cl4.na).toBe(1);
    // scored = 3 (impl + partial + not_impl); (100 + 50) / 3 = 50
    expect(cl4.pct).toBe(50);
    expect(cl4.notImplemented).toBe(1);

    const cl5 = c.byClause.find((g) => g.clause === 5)!;
    expect(cl5.pct).toBe(100);

    // clause 6 only had an inapplicable item → no group
    expect(c.byClause.some((g) => g.clause === 6)).toBe(false);

    // overall: implemented 2, partial 1, scored 4 → (200 + 50)/4 = 62.5 → 63
    expect(c.scored).toBe(4);
    expect(c.overallPct).toBe(63);
  });
});
