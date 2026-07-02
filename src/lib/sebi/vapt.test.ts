import { describe, it, expect } from "vitest";
import {
  VAPT_SCOPE_TYPES,
  VAPT_SEVERITIES,
  isVaptScopeType,
  totalCount,
  closedCount,
  closurePct,
  deadlineState,
  vaptTimeline,
  vaptDeadlines,
  summarizeVapt,
  type SeverityCounts,
  type VaptInput,
} from "./vapt";

const NOW = new Date("2026-06-11T00:00:00Z");
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000);
const zero: SeverityCounts = { critical: 0, high: 0, medium: 0, low: 0 };

describe("SEBI VAPT register", () => {
  it("defines the ten official scope areas and four severity bands", () => {
    expect(VAPT_SCOPE_TYPES.length).toBe(10);
    expect(VAPT_SEVERITIES).toEqual(["critical", "high", "medium", "low"]);
    expect(isVaptScopeType("external_pt")).toBe(true);
    expect(isVaptScopeType("nonsense")).toBe(false);
  });

  it("totals, closed count and closure percent", () => {
    const identified: SeverityCounts = {
      critical: 2,
      high: 3,
      medium: 5,
      low: 10,
    };
    const open: SeverityCounts = { critical: 1, high: 0, medium: 2, low: 1 };
    expect(totalCount(identified)).toBe(20);
    expect(totalCount(open)).toBe(4);
    expect(closedCount(identified, open)).toBe(16);
    expect(closurePct(identified, open)).toBe(80);
    // No findings → fully closed by definition.
    expect(closurePct(zero, zero)).toBe(100);
  });

  it("classifies a single deadline state", () => {
    expect(deadlineState(null, NOW, null)).toBe("on_track");
    expect(deadlineState(daysAgo(-1), NOW, daysAgo(2))).toBe("done"); // doneAt set
    expect(deadlineState(daysAgo(1), NOW, null)).toBe("overdue"); // past
    expect(
      deadlineState(new Date(NOW.getTime() + 5 * 86_400_000), NOW, null),
    ).toBe("due_soon"); // within 14d
    expect(
      deadlineState(new Date(NOW.getTime() + 60 * 86_400_000), NOW, null),
    ).toBe("on_track");
  });

  it("computes the Table-19 timeline (1mo report, 3mo closure, 5mo revalidation)", () => {
    // Completed 40 days ago, report not yet submitted → report overdue (30d).
    const v: VaptInput = {
      completedAt: daysAgo(40),
      reportSubmittedAt: null,
      revalidatedAt: null,
      open: { critical: 1, high: 0, medium: 0, low: 0 },
    };
    const t = vaptTimeline(v, NOW);
    // reportDueAt = completedAt + 30d (= 10 days ago) → overdue
    expect(t.reportState).toBe("overdue");
    // revalidationDueAt = completedAt + 150d (future) → on track
    expect(t.revalidationState).toBe("on_track");
    expect(t.reportDueAt!.getTime()).toBe(daysAgo(10).getTime());
    expect(t.revalidationDueAt!.getTime()).toBe(daysAgo(-110).getTime());
  });

  it("closure clock starts at report submission and closes when no open vulns remain", () => {
    const submitted = daysAgo(100); // closure due = submitted + 90d = 10 days ago
    const stillOpen: VaptInput = {
      completedAt: daysAgo(120),
      reportSubmittedAt: submitted,
      revalidatedAt: null,
      open: { critical: 0, high: 1, medium: 0, low: 0 },
    };
    expect(vaptTimeline(stillOpen, NOW).closureState).toBe("overdue");
    // Same dates but all closed → closure is "done", not overdue.
    const allClosed: VaptInput = { ...stillOpen, open: zero };
    expect(vaptTimeline(allClosed, NOW).closureState).toBe("done");
  });

  it("flattens the Table-19 deadlines for calendar/escalation use", () => {
    const v: VaptInput = {
      completedAt: daysAgo(40),
      reportSubmittedAt: null,
      revalidatedAt: null,
      open: { critical: 1, high: 0, medium: 0, low: 0 },
    };
    const dl = vaptDeadlines(v, NOW);
    expect(dl.map((d) => d.label)).toEqual([
      "VAPT report",
      "VAPT closure",
      "VAPT revalidation",
    ]);
    // Report due 10 days ago → overdue; revalidation in future → on track.
    expect(dl[0].state).toBe("overdue");
    expect(dl[2].state).toBe("on_track");
    // No anchor (never completed) → no deadlines.
    expect(
      vaptDeadlines(
        {
          completedAt: null,
          reportSubmittedAt: null,
          revalidatedAt: null,
          open: zero,
        },
        NOW,
      ),
    ).toEqual([]);
  });

  it("summarizes the register (open count, open critical/high, overdue)", () => {
    const rows: (VaptInput & { status: "planned" | "closed" })[] = [
      {
        status: "planned",
        completedAt: daysAgo(40),
        reportSubmittedAt: null,
        revalidatedAt: null,
        open: { critical: 2, high: 1, medium: 0, low: 0 },
      },
      {
        status: "closed",
        completedAt: daysAgo(200),
        reportSubmittedAt: daysAgo(190),
        revalidatedAt: daysAgo(60),
        open: zero,
      },
    ];
    const s = summarizeVapt(rows, NOW);
    expect(s.total).toBe(2);
    expect(s.open).toBe(1); // one not closed
    expect(s.openCritical).toBe(2);
    expect(s.openHigh).toBe(1);
    expect(s.overdue).toBe(1); // the planned one has an overdue report deadline
  });
});
