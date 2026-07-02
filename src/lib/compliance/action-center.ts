import { prisma } from "@/lib/prisma";

export type ActionRow = {
  id: string;
  title: string;
  priority: "critical" | "high" | "med" | "low";
  status: string;
  owner: string | null;
  dueDate: string | null;
  control: string;
  assessmentId: string;
};

export type ActionView = "active" | "closed" | "all";

export type ActionCenterData = {
  rows: ActionRow[];
  counts: { critical: number; high: number; med: number };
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
 * Every open remediation action across the org's assessments, priority-sorted
 * (critical first, then earliest due). Single org-scoped query (no N+1).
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

  const rows: ActionRow[] = tasks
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
    }))
    .sort((a, b) => {
      const p = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      if (p !== 0) return p;
      // earliest due first; nulls last
      if (a.dueDate && b.dueDate) return a.dueDate.localeCompare(b.dueDate);
      if (a.dueDate) return -1;
      if (b.dueDate) return 1;
      return 0;
    });

  return {
    rows,
    counts: {
      critical: rows.filter((r) => r.priority === "critical").length,
      high: rows.filter((r) => r.priority === "high").length,
      med: rows.filter((r) => r.priority === "med").length,
    },
  };
}
