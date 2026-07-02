import { describe, it, expect } from "vitest";
import {
  deriveObligationStatus,
  nextDueDate,
  cadenceMonths,
  obligationRollup,
  suggestedObligations,
  groupByMonth,
  type CalendarItem,
} from "./obligations";

const NOW = new Date("2026-06-15T00:00:00Z");
const d = (s: string) => new Date(s);

describe("iso/obligations status", () => {
  it("derives overdue / due / upcoming / completed", () => {
    expect(deriveObligationStatus(d("2026-06-01"), null, NOW)).toBe("overdue");
    expect(deriveObligationStatus(d("2026-06-30"), null, NOW)).toBe("due"); // within 30d
    expect(deriveObligationStatus(d("2026-12-01"), null, NOW)).toBe("upcoming");
    expect(deriveObligationStatus(d("2026-06-01"), d("2026-05-30"), NOW)).toBe(
      "completed",
    );
  });

  it("advances due dates by cadence; ad-hoc has no recurrence", () => {
    expect(cadenceMonths("annual")).toBe(12);
    expect(cadenceMonths("triennial")).toBe(36);
    expect(cadenceMonths("adhoc")).toBeNull();
    expect(
      nextDueDate(d("2026-06-15"), "annual")?.toISOString().slice(0, 10),
    ).toBe("2027-06-15");
    expect(nextDueDate(d("2026-06-15"), "adhoc")).toBeNull();
  });

  it("rolls up by derived status", () => {
    const r = obligationRollup(
      [
        { dueDate: d("2026-06-01"), completedAt: null, cadence: "annual" },
        { dueDate: d("2026-06-30"), completedAt: null, cadence: "annual" },
        { dueDate: d("2026-12-01"), completedAt: null, cadence: "annual" },
        {
          dueDate: d("2026-01-01"),
          completedAt: d("2026-01-02"),
          cadence: "annual",
        },
      ],
      NOW,
    );
    expect(r).toEqual({
      total: 4,
      overdue: 1,
      due: 1,
      upcoming: 1,
      completed: 1,
    });
  });
});

describe("iso/obligations suggestions + calendar", () => {
  it("always proposes the three annual ISMS obligations, plus cert dates", () => {
    const base = suggestedObligations(null, NOW);
    expect(base.map((o) => o.type).sort()).toEqual([
      "internal_audit_due",
      "mgmt_review_due",
      "risk_review",
    ]);

    const withCert = suggestedObligations(
      { nextAuditDate: d("2026-09-15"), expiresAt: d("2029-06-15") },
      NOW,
    );
    expect(withCert.some((o) => o.type === "surveillance")).toBe(true);
    expect(withCert.find((o) => o.type === "recertification")?.cadence).toBe(
      "triennial",
    );
  });

  it("ignores past cert dates", () => {
    const s = suggestedObligations(
      { nextAuditDate: d("2025-01-01"), expiresAt: d("2025-01-01") },
      NOW,
    );
    expect(s.some((o) => o.type === "surveillance")).toBe(false);
    expect(s.some((o) => o.type === "recertification")).toBe(false);
  });

  it("groups calendar items into chronological months", () => {
    const items: CalendarItem[] = [
      {
        id: "b",
        type: "surveillance",
        title: "B",
        ownerRole: null,
        dueDate: d("2026-09-10"),
        status: "upcoming",
      },
      {
        id: "a",
        type: "internal_audit_due",
        title: "A",
        ownerRole: null,
        dueDate: d("2026-07-01"),
        status: "due",
      },
    ];
    const months = groupByMonth(items);
    expect(months.map((m) => m.monthKey)).toEqual(["2026-07", "2026-09"]);
    expect(months[0].label).toBe("July 2026");
  });
});
