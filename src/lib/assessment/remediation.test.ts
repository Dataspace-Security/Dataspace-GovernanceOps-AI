import { describe, it, expect } from "vitest";
import {
  scoreRemediation,
  prioritizeRemediation,
  detectOverdue,
} from "./remediation";
import type { RemediationItem, RemediationPriority } from "./types";

// Fixed "now" so all date math is deterministic.
const NOW = new Date("2024-06-15T00:00:00Z");

function daysFromNow(days: number): Date {
  return new Date(Date.UTC(2024, 5, 15 + days));
}

function makeItem(overrides: Partial<RemediationItem>): RemediationItem {
  const base: RemediationItem = {
    id: overrides.id ?? "item-1",
    title: overrides.title ?? "Remediation",
    description: overrides.description ?? "",
    priority: overrides.priority ?? "medium",
    status: overrides.status ?? "pending",
    dueDate: overrides.dueDate ?? null,
    effort: overrides.effort ?? 1,
    category: overrides.category ?? "general",
    assignee: overrides.assignee ?? undefined,
    linkedRiskId: overrides.linkedRiskId ?? undefined,
    createdAt: overrides.createdAt ?? NOW,
  };
  return base;
}

// ── scoreRemediation ──────────────────────────────────────────────

describe("scoreRemediation", () => {
  it("scores mixed status items correctly", () => {
    const items: RemediationItem[] = [
      makeItem({ id: "1", status: "completed", effort: 5 }),
      makeItem({ id: "2", status: "in_progress", effort: 3 }),
      makeItem({ id: "3", status: "pending", effort: 2 }),
    ];
    const s = scoreRemediation(items, NOW);
    expect(s.total).toBe(3);
    expect(s.completed).toBe(1);
    expect(s.inProgress).toBe(1);
    expect(s.pending).toBe(1);
    expect(s.overdue).toBe(0);
    expect(s.completionPercentage).toBeCloseTo(33.33, 1);
  });

  it("returns 100% completion when all items are completed", () => {
    const items: RemediationItem[] = [
      makeItem({ id: "1", status: "completed" }),
      makeItem({ id: "2", status: "completed" }),
    ];
    const s = scoreRemediation(items, NOW);
    expect(s.completionPercentage).toBe(100);
    expect(s.completed).toBe(2);
  });

  it("returns zeros and 0% for empty input", () => {
    const s = scoreRemediation([], NOW);
    expect(s.total).toBe(0);
    expect(s.completed).toBe(0);
    expect(s.inProgress).toBe(0);
    expect(s.pending).toBe(0);
    expect(s.overdue).toBe(0);
    expect(s.completionPercentage).toBe(0);
    expect(s.totalEffort).toBe(0);
    expect(s.completedEffort).toBe(0);
    expect(s.criticalRemaining).toBe(0);
    expect(s.nextDeadline).toBeNull();
    expect(Object.values(s.byPriority).every((v) => v === 0)).toBe(true);
    expect(Object.values(s.byCategory).every((v) => v === 0)).toBe(true);
  });

  it("calculates totalEffort and completedEffort correctly", () => {
    const items: RemediationItem[] = [
      makeItem({ id: "1", status: "completed", effort: 5 }),
      makeItem({ id: "2", status: "in_progress", effort: 3 }),
      makeItem({ id: "3", status: "pending", effort: 8 }),
    ];
    const s = scoreRemediation(items, NOW);
    expect(s.totalEffort).toBe(16);
    expect(s.completedEffort).toBe(5);
  });

  it("criticalRemaining counts only non-completed critical items", () => {
    const items: RemediationItem[] = [
      makeItem({ id: "1", priority: "critical", status: "pending" }),
      makeItem({ id: "2", priority: "critical", status: "in_progress" }),
      makeItem({ id: "3", priority: "critical", status: "completed" }),
      makeItem({ id: "4", priority: "high", status: "pending" }),
    ];
    const s = scoreRemediation(items, NOW);
    expect(s.criticalRemaining).toBe(2);
  });

  it("nextDeadline is the earliest non-completed dueDate", () => {
    const items: RemediationItem[] = [
      makeItem({ id: "1", status: "pending", dueDate: daysFromNow(30) }),
      makeItem({ id: "2", status: "in_progress", dueDate: daysFromNow(5) }),
      makeItem({ id: "3", status: "completed", dueDate: daysFromNow(1) }),
      makeItem({ id: "4", status: "pending", dueDate: daysFromNow(15) }),
    ];
    const s = scoreRemediation(items, NOW);
    expect(s.nextDeadline?.getTime()).toBe(daysFromNow(5).getTime());
  });
});

// ── prioritizeRemediation ─────────────────────────────────────────

describe("prioritizeRemediation", () => {
  it("sorts critical items first", () => {
    const items: RemediationItem[] = [
      makeItem({
        id: "low",
        priority: "low",
        dueDate: daysFromNow(1),
        effort: 5,
      }),
      makeItem({
        id: "critical",
        priority: "critical",
        dueDate: daysFromNow(100),
        effort: 1,
      }),
      makeItem({
        id: "high",
        priority: "high",
        dueDate: daysFromNow(1),
        effort: 5,
      }),
    ];
    const sorted = prioritizeRemediation(items, NOW);
    expect(sorted[0].priority).toBe("critical");
    expect(sorted[1].priority).toBe("high");
    expect(sorted[2].priority).toBe("low");
  });

  it("sorts by dueDate within same priority (earliest first)", () => {
    const items: RemediationItem[] = [
      makeItem({
        id: "1",
        priority: "high",
        dueDate: daysFromNow(30),
        effort: 1,
      }),
      makeItem({
        id: "2",
        priority: "high",
        dueDate: daysFromNow(5),
        effort: 1,
      }),
      makeItem({
        id: "3",
        priority: "high",
        dueDate: daysFromNow(15),
        effort: 1,
      }),
    ];
    const sorted = prioritizeRemediation(items, NOW);
    expect(sorted[0].id).toBe("2");
    expect(sorted[1].id).toBe("3");
    expect(sorted[2].id).toBe("1");
  });

  it("null dueDate goes to end within same priority", () => {
    const items: RemediationItem[] = [
      makeItem({
        id: "1",
        priority: "medium",
        dueDate: daysFromNow(10),
        effort: 1,
      }),
      makeItem({ id: "2", priority: "medium", dueDate: null, effort: 1 }),
      makeItem({
        id: "3",
        priority: "medium",
        dueDate: daysFromNow(5),
        effort: 1,
      }),
    ];
    const sorted = prioritizeRemediation(items, NOW);
    expect(sorted[0].id).toBe("3");
    expect(sorted[1].id).toBe("1");
    expect(sorted[2].id).toBe("2");
    expect(sorted[2].dueDate).toBeNull();
  });

  it("higher effort comes first at same priority and due date", () => {
    const items: RemediationItem[] = [
      makeItem({
        id: "1",
        priority: "critical",
        dueDate: daysFromNow(10),
        effort: 3,
      }),
      makeItem({
        id: "2",
        priority: "critical",
        dueDate: daysFromNow(10),
        effort: 8,
      }),
      makeItem({
        id: "3",
        priority: "critical",
        dueDate: daysFromNow(10),
        effort: 1,
      }),
    ];
    const sorted = prioritizeRemediation(items, NOW);
    expect(sorted[0].effort).toBe(8);
    expect(sorted[1].effort).toBe(3);
    expect(sorted[2].effort).toBe(1);
  });
});

// ── detectOverdue ─────────────────────────────────────────────────

describe("detectOverdue", () => {
  it("finds past-due non-completed items", () => {
    const items: RemediationItem[] = [
      makeItem({ id: "1", status: "pending", dueDate: daysFromNow(-5) }),
      makeItem({ id: "2", status: "in_progress", dueDate: daysFromNow(-10) }),
    ];
    const overdue = detectOverdue(items, NOW);
    expect(overdue).toHaveLength(2);
    expect(overdue.map((i) => i.id)).toEqual(["1", "2"]);
  });

  it("ignores completed items even if past due", () => {
    const items: RemediationItem[] = [
      makeItem({ id: "1", status: "completed", dueDate: daysFromNow(-10) }),
      makeItem({ id: "2", status: "pending", dueDate: daysFromNow(-5) }),
    ];
    const overdue = detectOverdue(items, NOW);
    expect(overdue).toHaveLength(1);
    expect(overdue[0].id).toBe("2");
  });

  it("returns empty for empty input", () => {
    expect(detectOverdue([], NOW)).toEqual([]);
  });

  it("does not flag items with future due dates", () => {
    const items: RemediationItem[] = [
      makeItem({ id: "1", status: "pending", dueDate: daysFromNow(10) }),
      makeItem({ id: "2", status: "pending", dueDate: daysFromNow(20) }),
    ];
    expect(detectOverdue(items, NOW)).toEqual([]);
  });
});
