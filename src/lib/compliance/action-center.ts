import { prisma } from "@/lib/prisma";
import { computeBlocked } from "@/lib/assessment";
import { loadEngineControls } from "./engine";
import { buildActionPlan } from "@/lib/assessment";
import type { EngineItem } from "@/lib/assessment";

export type ActionRow = {
  id: string;
  title: string;
  priority: "critical" | "high" | "med" | "low";
  status: string;
  owner: string | null;
  dueDate: string | null;
  control: string;
  assessmentId: string;
  /** "task" = accepted into RemediationTask, "plan" = unaccepted action-plan item */
  kind: "task" | "plan";
};

export type ActionView = "active" | "closed" | "all";

export type ActionCenterData = {
  rows: ActionRow[];
  counts: {
    critical: number;
    high: number;
    med: number;
    low: number;
    total: number;
  };
};

/** Pure: the Prisma status filter for a view ("active" = not closed). */
export function statusWhereForView(view: ActionView) {
  if (view === "closed") return { status: "closed" as const };
  if (view === "all") return {};
  return { status: { not: "closed" as const } };
}

const PRIORITY_RANK: Record<ActionRow["priority"], number> = {
  critical: 0,
  high: 1,
  med: 2,
  low: 3,
};

/**
 * Every open action across the org's assessments, including unaccepted action-plan
 * entries. This bridges the gap between the assessment's action-plan tab (which
 * shows items derived from gap analysis) and the Action Center (which previously
 * only showed accepted RemediationTask rows).
 *
 * `scope` controls what the framework filter means:
 * - "mapping" (default): tasks whose control maps to the framework — the core
 *   Action Center's crosswalk view (a DPDP task that also satisfies ISO shows
 *   under the ISO filter).
 * - "assessment": tasks belonging to that framework's own assessment — used by
 *   standalone workspaces (/sebi/tasks) so crosswalked DPDP-assessment tasks
 *   don't leak in.
 */
export async function getOrgActionPlan(
  orgId: string,
  framework: string = "all",
  view: ActionView = "active",
  scope: "mapping" | "assessment" = "mapping",
): Promise<ActionCenterData> {
  const controlFilter =
    framework === "all" || scope === "assessment"
      ? null
      : new Set(
          (
            await prisma.frameworkMapping.findMany({
              where: { framework: { key: framework } },
              select: { universalControlId: true },
            })
          ).map((m) => m.universalControlId),
        );

  // ── 1. Accepted remediation tasks (created via "Accept → tasks") ──
  const tasks = await prisma.remediationTask.findMany({
    where: {
      orgId,
      ...statusWhereForView(view),
      ...(scope === "assessment" && framework !== "all"
        ? { item: { assessment: { frameworkIds: { has: framework } } } }
        : {}),
    },
    include: {
      assignedTo: { select: { name: true, email: true } },
      item: {
        select: {
          assessmentId: true,
          universalControlId: true,
          control: { select: { title: true } },
        },
      },
    },
  });

  // ── 2. Unaccepted action-plan entries (rule-based plan from assessments,
  //    not yet turned into tasks) ──
  const allAssessments = await prisma.assessment.findMany({
    where: {
      orgId,
      // Standalone workspaces only see their own framework's assessment.
      ...(scope === "assessment" && framework !== "all"
        ? { frameworkIds: { has: framework } }
        : {}),
    },
    select: { id: true, frameworkIds: true, createdAt: true },
  });

  const planRows: ActionRow[] = [];
  // Plan entries are always open, so they never belong in the "closed" view.
  if (allAssessments.length > 0 && view !== "closed") {
    const allControls = await loadEngineControls();
    const controlTitleMap = new Map(allControls.map((c) => [c.id, c.title]));

    for (const assessment of allAssessments) {
      const dbItems = await prisma.assessmentItem.findMany({
        where: { assessmentId: assessment.id, applicable: true },
        select: { universalControlId: true, status: true },
      });
      const controlIds = [...new Set(dbItems.map((i) => i.universalControlId))];
      const controls = allControls.filter((c) => controlIds.includes(c.id));
      const items: EngineItem[] = dbItems.map((i) => ({
        controlId: i.universalControlId,
        status: i.status,
        applicable: true,
      }));
      const blocked = computeBlocked(controls, items);
      const plan = buildActionPlan(controls, items, blocked);

      const acceptedControlIds = new Set(
        (
          await prisma.remediationTask.findMany({
            where: { item: { assessmentId: assessment.id } },
            select: { item: { select: { universalControlId: true } } },
          })
        ).map(
          (t) => (t.item as { universalControlId: string }).universalControlId,
        ),
      );

      for (const entry of plan) {
        if (acceptedControlIds.has(entry.controlId)) continue;
        if (controlFilter && !controlFilter.has(entry.controlId)) continue;
        planRows.push({
          id: `plan-${assessment.id}-${entry.controlId}`,
          title: entry.activity,
          priority: entry.priority,
          status: "open",
          owner: null,
          // Anchor to when the assessment was created so the due date is
          // stable (and can become overdue) instead of rolling forward daily.
          dueDate: new Date(
            assessment.createdAt.getTime() + entry.dueInDays * 86400000,
          )
            .toISOString()
            .slice(0, 10),
          control: controlTitleMap.get(entry.controlId) ?? entry.controlCode,
          assessmentId: assessment.id,
          kind: "plan",
        });
      }
    }
  }

  // Build rows from accepted tasks
  const acceptedRows: ActionRow[] = tasks
    .filter(
      (t) => !controlFilter || controlFilter.has(t.item.universalControlId),
    )
    .map((t) => ({
      id: t.id,
      title: t.title,
      priority: t.priority as ActionRow["priority"],
      status: t.status,
      owner: t.assignedTo?.name ?? t.assignedTo?.email ?? null,
      dueDate: t.dueDate ? t.dueDate.toISOString().slice(0, 10) : null,
      control: t.item.control.title,
      assessmentId: t.item.assessmentId,
      kind: "task",
    }));

  const allRows = [...acceptedRows, ...planRows].sort((a, b) => {
    const p = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
    if (p !== 0) return p;
    if (a.dueDate && b.dueDate) return a.dueDate.localeCompare(b.dueDate);
    if (a.dueDate) return -1;
    if (b.dueDate) return 1;
    return 0;
  });

  return {
    rows: allRows,
    counts: {
      critical: allRows.filter((r) => r.priority === "critical").length,
      high: allRows.filter((r) => r.priority === "high").length,
      med: allRows.filter((r) => r.priority === "med").length,
      low: allRows.filter((r) => r.priority === "low").length,
      total: allRows.length,
    },
  };
}
