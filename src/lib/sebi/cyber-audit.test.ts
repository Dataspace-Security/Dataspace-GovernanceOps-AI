import { describe, it, expect } from "vitest";
import {
  CYBER_AUDIT_STATUS_ORDER,
  cyberAuditPeriodicity,
  cyberAuditTimeline,
  criticalCoveragePct,
  summarizeCyberAudits,
  type CyberAuditInput,
} from "./cyber-audit";
import type { SeverityCounts } from "./vapt";

const NOW = new Date("2026-06-11T00:00:00Z");
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000);
const zero: SeverityCounts = { critical: 0, high: 0, medium: 0, low: 0 };

describe("SEBI cyber-audit workflow", () => {
  it("has the six-stage status lifecycle", () => {
    expect(CYBER_AUDIT_STATUS_ORDER).toEqual([
      "planned",
      "in_progress",
      "report_submitted",
      "closure_in_progress",
      "follow_on",
      "closed",
    ]);
  });

  it("applies Table-21 periodicity (twice-yearly vs annual)", () => {
    expect(cyberAuditPeriodicity("mii", false)).toBe("twice_yearly");
    expect(cyberAuditPeriodicity("qualified", false)).toBe("twice_yearly");
    // Mid/Small only twice-yearly when providing IBT / Algo trading.
    expect(cyberAuditPeriodicity("mid_size", true)).toBe("twice_yearly");
    expect(cyberAuditPeriodicity("mid_size", false)).toBe("annual");
    expect(cyberAuditPeriodicity("small_size", true)).toBe("twice_yearly");
    expect(cyberAuditPeriodicity("self_certification", true)).toBe("annual");
  });

  it("computes the Table-22 timeline (1mo report, 3mo closure, 5mo follow-on)", () => {
    // Completed 40 days ago, report not yet submitted → report overdue (30d).
    const v: CyberAuditInput = {
      completedAt: daysAgo(40),
      reportSubmittedAt: null,
      followOnAuditAt: null,
      open: { critical: 1, high: 0, medium: 0, low: 0 },
    };
    const t = cyberAuditTimeline(v, NOW);
    expect(t.reportState).toBe("overdue");
    expect(t.followOnState).toBe("on_track"); // completed + 150d is future
    expect(t.reportDueAt!.getTime()).toBe(daysAgo(10).getTime());
    expect(t.followOnDueAt!.getTime()).toBe(daysAgo(-110).getTime());
  });

  it("closure clock starts at report submission and closes when no open observations remain", () => {
    const submitted = daysAgo(100); // closure due = submitted + 90d = 10 days ago
    const open: CyberAuditInput = {
      completedAt: daysAgo(120),
      reportSubmittedAt: submitted,
      followOnAuditAt: null,
      open: { critical: 0, high: 2, medium: 0, low: 0 },
    };
    expect(cyberAuditTimeline(open, NOW).closureState).toBe("overdue");
    expect(cyberAuditTimeline({ ...open, open: zero }, NOW).closureState).toBe(
      "done",
    );
  });

  it("computes critical-system coverage percent (§4.4 target 100%)", () => {
    expect(criticalCoveragePct(10, 10)).toBe(100);
    expect(criticalCoveragePct(5, 10)).toBe(50);
    expect(criticalCoveragePct(0, 0)).toBe(0);
    expect(criticalCoveragePct(12, 10)).toBe(100); // clamped
  });

  it("summarizes the register (open, open critical/high, overdue)", () => {
    const rows: (CyberAuditInput & { status: "planned" | "closed" })[] = [
      {
        status: "planned",
        completedAt: daysAgo(40),
        reportSubmittedAt: null,
        followOnAuditAt: null,
        open: { critical: 1, high: 2, medium: 0, low: 0 },
      },
      {
        status: "closed",
        completedAt: daysAgo(220),
        reportSubmittedAt: daysAgo(210),
        followOnAuditAt: daysAgo(80),
        open: zero,
      },
    ];
    const s = summarizeCyberAudits(rows, NOW);
    expect(s.total).toBe(2);
    expect(s.open).toBe(1);
    expect(s.openCritical).toBe(1);
    expect(s.openHigh).toBe(2);
    expect(s.overdue).toBe(1);
  });
});
