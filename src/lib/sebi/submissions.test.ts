import { describe, it, expect } from "vitest";
import {
  SUBMISSION_KIND_ORDER,
  suggestReportingAuthority,
  submissionState,
  summarizeSubmissions,
  overdueSubmissions,
  type SubmissionStatus,
} from "./submissions";

const NOW = new Date("2026-06-11T00:00:00Z");
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000);

describe("SEBI submission tracker", () => {
  it("lists the statutory submission kinds", () => {
    expect(SUBMISSION_KIND_ORDER).toContain("vapt_report");
    expect(SUBMISSION_KIND_ORDER).toContain("cyber_audit_report");
    expect(SUBMISSION_KIND_ORDER).toContain("cci");
    expect(new Set(SUBMISSION_KIND_ORDER).size).toBe(
      SUBMISSION_KIND_ORDER.length,
    );
  });

  it("suggests the reporting authority by RE type (Tables 17/23)", () => {
    expect(suggestReportingAuthority("stock_broker")).toBe(
      "stock_exchanges_depositories",
    );
    expect(suggestReportingAuthority("depository_participant")).toBe(
      "stock_exchanges_depositories",
    );
    expect(suggestReportingAuthority("investment_adviser")).toBe("basl");
    expect(suggestReportingAuthority("mii")).toBe("sebi");
    expect(suggestReportingAuthority("mutual_fund")).toBe("sebi");
  });

  it("derives overdue from dueAt only while still pending", () => {
    expect(submissionState({ status: "pending", dueAt: daysAgo(1) }, NOW)).toBe(
      "overdue",
    );
    expect(
      submissionState({ status: "pending", dueAt: daysAgo(-5) }, NOW),
    ).toBe("pending");
    expect(submissionState({ status: "pending", dueAt: null }, NOW)).toBe(
      "pending",
    );
    // A submitted/acknowledged filing is never "overdue", even past its due date.
    expect(
      submissionState({ status: "submitted", dueAt: daysAgo(10) }, NOW),
    ).toBe("submitted");
    expect(
      submissionState({ status: "acknowledged", dueAt: daysAgo(10) }, NOW),
    ).toBe("acknowledged");
  });

  it("summarizes the register", () => {
    const rows: { status: SubmissionStatus; dueAt: Date | null }[] = [
      { status: "pending", dueAt: daysAgo(2) }, // overdue
      { status: "pending", dueAt: daysAgo(-10) }, // pending
      { status: "submitted", dueAt: daysAgo(40) }, // submitted
      { status: "acknowledged", dueAt: daysAgo(80) }, // acknowledged
    ];
    expect(summarizeSubmissions(rows, NOW)).toEqual({
      total: 4,
      pending: 1,
      overdue: 1,
      submitted: 1,
      acknowledged: 1,
    });
  });

  it("lists overdue submissions for escalation", () => {
    const rows = [
      {
        id: "a",
        kind: "vapt_report" as const,
        periodLabel: "H1 FY2026-27",
        status: "pending" as const,
        dueAt: daysAgo(3),
      },
      {
        id: "b",
        kind: "cci" as const,
        periodLabel: "H1 FY2026-27",
        status: "submitted" as const,
        dueAt: daysAgo(3),
      },
    ];
    const overdue = overdueSubmissions(rows, NOW);
    expect(overdue.map((o) => o.id)).toEqual(["a"]); // submitted one excluded
  });
});
