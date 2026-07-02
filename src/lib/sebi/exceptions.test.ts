import { describe, it, expect } from "vitest";
import {
  EXCEPTION_CATEGORIES,
  EXCEPTION_CATEGORY_LABEL,
  isExceptionRisk,
  summarizeExceptions,
  type ExceptionInput,
} from "./exceptions";

const NOW = new Date("2026-06-11T00:00:00Z");
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000);

describe("SEBI exception register", () => {
  it("defines the three Table-20 categories with examples", () => {
    expect(EXCEPTION_CATEGORIES.map((c) => c.key)).toEqual([
      "absence_of_control",
      "control_with_exceptions",
      "inconsistently_implemented",
    ]);
    for (const c of EXCEPTION_CATEGORIES) {
      expect(c.example.length).toBeGreaterThan(0);
      expect(EXCEPTION_CATEGORY_LABEL[c.key]).toBe(c.label);
    }
  });

  it("validates risk ratings", () => {
    expect(isExceptionRisk("critical")).toBe(true);
    expect(isExceptionRisk("severe")).toBe(false);
  });

  it("summarizes open / unapproved / overdue / high-risk", () => {
    const rows: ExceptionInput[] = [
      // open, unapproved, high risk
      {
        closed: false,
        boardApproved: false,
        approvedTimeline: null,
        riskRating: "high",
      },
      // open, approved but timeline lapsed (overdue), critical
      {
        closed: false,
        boardApproved: true,
        approvedTimeline: daysAgo(5),
        riskRating: "critical",
      },
      // open, approved, future timeline, medium
      {
        closed: false,
        boardApproved: true,
        approvedTimeline: daysAgo(-10),
        riskRating: "medium",
      },
      // closed → ignored everywhere
      {
        closed: true,
        boardApproved: true,
        approvedTimeline: daysAgo(30),
        riskRating: "critical",
      },
    ];
    expect(summarizeExceptions(rows, NOW)).toEqual({
      total: 4,
      open: 3,
      unapproved: 1,
      overdue: 1,
      openHighRisk: 2,
    });
  });
});
