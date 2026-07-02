import type {
  ActionPlanEntry,
  EngineControl,
  EngineItem,
  Priority,
} from "./types";

const PRIORITY_RANK: Record<Priority, number> = {
  critical: 0,
  high: 1,
  med: 2,
  low: 3,
};

const DUE_DAYS: Record<Priority, number> = {
  critical: 30,
  high: 45,
  med: 60,
  low: 90,
};

function basePriority(riskWeight: number): Priority {
  if (riskWeight >= 5) return "critical";
  if (riskWeight >= 4) return "high";
  if (riskWeight >= 3) return "med";
  return "low";
}

/** Bump a priority up one level (low→med→high→critical). */
function bump(p: Priority): Priority {
  const order: Priority[] = ["low", "med", "high", "critical"];
  return order[Math.min(order.length - 1, order.indexOf(p) + 1)];
}

/**
 * Rule-based Management Action Plan: one prioritised entry per control with open
 * gaps (any applicable item not implemented / partial). Priority derives from the
 * control's risk weight, bumped one level if fully not implemented. Sorted by
 * priority, then unblocked-first, then code. Pure.
 */
export function buildActionPlan(
  controls: EngineControl[],
  items: EngineItem[],
  blocked: Map<string, { blocked: boolean }>,
): ActionPlanEntry[] {
  const open = new Map<string, { hasOpen: boolean; allNotImpl: boolean }>();
  for (const it of items) {
    if (!it.applicable || it.status === "na") continue;
    const cur = open.get(it.controlId) ?? { hasOpen: false, allNotImpl: true };
    if (it.status === "not_implemented" || it.status === "partial")
      cur.hasOpen = true;
    if (it.status !== "not_implemented") cur.allNotImpl = false;
    open.set(it.controlId, cur);
  }

  const entries: ActionPlanEntry[] = [];
  for (const c of controls) {
    const o = open.get(c.id);
    if (!o || !o.hasOpen) continue;
    let priority = basePriority(c.riskWeight);
    if (o.allNotImpl && c.riskWeight >= 4) priority = bump(priority);
    const isBlocked = blocked.get(c.id)?.blocked ?? false;
    entries.push({
      controlId: c.id,
      controlCode: c.code,
      priority,
      activity: `Implement ${c.title}`,
      ownerRole: c.owner ?? null,
      dueInDays: DUE_DAYS[priority],
      blocked: isBlocked,
    });
  }

  entries.sort(
    (a, b) =>
      PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] ||
      Number(a.blocked) - Number(b.blocked) ||
      a.controlCode.localeCompare(b.controlCode),
  );
  return entries;
}
