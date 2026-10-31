import { prisma } from "@/lib/prisma";
import { buildHeatMap, riskZone, type RiskRating } from "@/lib/governance";
import type { JourneyStep } from "@/components/ui";

const FRAMEWORK_ORDER = ["dpdp", "sebi_cscrf"];

export type DashboardData = {
  hasAssessment: boolean;
  latestId: string | null;
  kpis: {
    readiness: number;
    openGaps: number;
    highRisk: number;
    timelineDays: number | null;
  };
  /** Control-level posture rollup for Mission Control charts. */
  controlStatus: {
    implemented: number;
    partial: number;
    notImplemented: number;
    total: number;
  };
  trend: { date: string; value: number }[];
  frameworks: { key: string; name: string; score: number }[];
  heat: {
    rows: RiskRating[];
    cols: RiskRating[];
    cells: Record<
      string,
      { tone: "none" | "low" | "med" | "high"; count: number }
    >;
  };
  journey: JourneyStep[];
};

const LEVELS: RiskRating[] = ["high", "med", "low"];
const IMPACTS: RiskRating[] = ["low", "med", "high"];

export type ActivityItem = {
  type: "regulatory" | "readiness" | "audit" | "remediation";
  title: string;
  timestamp: string; // YYYY-MM-DD
  href?: string;
};

const AUDIT_LABEL: Record<string, string> = {
  "compliance.assessment.create": "New assessment created",
  "ai.policy.export": "Policy exported",
  "approval.decide": "Approval decision recorded",
  "regwatch.acknowledge": "Regulatory update triaged",
  "account.data.export": "Data export requested",
};
function humanizeAction(action: string): string {
  return AUDIT_LABEL[action] ?? action.replace(/[._]/g, " ");
}

/**
 * "AI Insights" activity feed, assembled from EXISTING data (regulatory updates,
 * readiness deltas, the org's audit trail, closed remediation) — no new model.
 */
export async function getActivityFeed(
  orgId: string,
  limit = 6,
): Promise<ActivityItem[]> {
  // These two reads are independent — fetch them concurrently.
  const [assessments, orgUsers] = await Promise.all([
    prisma.assessment.findMany({
      where: { orgId },
      orderBy: { createdAt: "desc" },
      select: { frameworkIds: true, readinessScore: true, createdAt: true },
    }),
    prisma.user.findMany({ where: { orgId }, select: { id: true } }),
  ]);
  // Mission Control is the DPDP / core workspace view — SEBI CSCRF and ISO 27001
  // have their own workspaces, so their regulatory updates and audit activity
  // are excluded here.
  const frameworkKeys = [
    ...new Set(assessments.flatMap((a) => a.frameworkIds)),
  ].filter((k) => k !== "sebi_cscrf" && k !== "iso_27001");
  const userIds = orgUsers.map((u) => u.id);

  const [updates, audits, closedTasks] = await Promise.all([
    frameworkKeys.length
      ? prisma.regulatoryUpdate.findMany({
          where: { framework: { key: { in: frameworkKeys } } },
          orderBy: { publishedAt: "desc" },
          take: 3,
          select: {
            title: true,
            publishedAt: true,
            _count: { select: { impactedControls: true } },
          },
        })
      : [],
    userIds.length
      ? prisma.auditLog.findMany({
          where: {
            actorId: { in: userIds },
            // Drop SEBI-workspace actions (sebi.policy.*, sebi.auditor_pack.*, …).
            NOT: { action: { startsWith: "sebi" } },
          },
          orderBy: { createdAt: "desc" },
          take: 3,
          select: { action: true, createdAt: true },
        })
      : [],
    prisma.remediationTask.findMany({
      where: { orgId, status: "closed" },
      orderBy: { closedAt: "desc" },
      take: 2,
      select: { title: true, closedAt: true },
    }),
  ]);

  const items: ActivityItem[] = [];
  for (const u of updates) {
    items.push({
      type: "regulatory",
      title: `${u.title} · ${u._count.impactedControls} controls impacted`,
      timestamp: u.publishedAt.toISOString(),
      href: "/governance/regulatory",
    });
  }
  if (assessments.length >= 2) {
    const d = assessments[0].readinessScore - assessments[1].readinessScore;
    if (d !== 0) {
      items.push({
        type: "readiness",
        title: `Readiness ${d > 0 ? "improved" : "declined"} ${Math.abs(d)}%`,
        timestamp: assessments[0].createdAt.toISOString(),
      });
    }
  }
  for (const a of audits) {
    items.push({
      type: "audit",
      title: humanizeAction(a.action),
      timestamp: a.createdAt.toISOString(),
    });
  }
  for (const t of closedTasks) {
    if (t.closedAt) {
      items.push({
        type: "remediation",
        title: `Remediation closed: ${t.title}`,
        timestamp: t.closedAt.toISOString(),
        href: "/action-center",
      });
    }
  }

  return items
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    .slice(0, limit)
    .map((i) => ({ ...i, timestamp: i.timestamp.slice(0, 10) }));
}

/**
 * Everything the Executive Dashboard needs, in one parallelised pass. Uses the
 * org's latest assessment for KPIs/heat/frameworks and the last 6 for the trend.
 * Degrades gracefully when the org has 0 or 1 assessments.
 */
export async function getDashboardData(
  orgId: string,
  framework: string = "all",
): Promise<DashboardData> {
  // Controls in scope for the selected framework (null = all frameworks).
  const controlFilter =
    framework === "all"
      ? null
      : new Set(
          (
            await prisma.frameworkMapping.findMany({
              where: { framework: { key: framework } },
              select: { universalControlId: true },
            })
          ).map((m) => m.universalControlId),
        );

  // Scope the headline assessment + trend to one framework. Mission Control is
  // the DPDP workspace, so default there; respect an explicit framework switch.
  const assessmentFramework = framework === "all" ? "dpdp" : framework;

  const [assessments, profileCount, remediationCounts] = await Promise.all([
    prisma.assessment.findMany({
      where: { orgId, frameworkIds: { has: assessmentFramework } },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        status: true,
        readinessScore: true,
        estimatedDays: true,
        createdAt: true,
        frameworkScores: {
          include: { framework: { select: { key: true, name: true } } },
        },
      },
    }),
    prisma.companyProfile.count({ where: { orgId } }),
    prisma.remediationTask.groupBy({
      by: ["status"],
      where: { orgId },
      _count: { _all: true },
    }),
  ]);

  const latest = assessments[0] ?? null;

  // Trend: oldest→newest, last 6 points.
  const trend = [...assessments]
    .reverse()
    .slice(-6)
    .map((a) => ({
      date: a.createdAt.toISOString().slice(0, 10),
      value: a.readinessScore,
    }));

  // Per-item detail for the latest assessment (gaps, high-risk, heat).
  const items = latest
    ? await prisma.assessmentItem.findMany({
        where: { assessmentId: latest.id, applicable: true },
        select: {
          status: true,
          universalControlId: true,
          control: { select: { title: true, riskWeight: true } },
        },
      })
    : [];

  const scopedItems = controlFilter
    ? items.filter((i) => controlFilter.has(i.universalControlId))
    : items;
  const openItems = scopedItems.filter(
    (i) => i.status === "not_implemented" || i.status === "partial",
  );
  const openGaps = openItems.length;
  const highRisk = new Set(
    openItems
      .filter((i) => i.control.riskWeight >= 4)
      .map((i) => i.universalControlId),
  ).size;

  // Control-level rollup (collapse questions → unique control ids by status).
  // Prefer worst status when a control has mixed question answers. Skip N/A.
  const byControl = new Map<
    string,
    "implemented" | "partial" | "not_implemented"
  >();
  const rank = { not_implemented: 0, partial: 1, implemented: 2 } as const;
  for (const i of scopedItems) {
    if (i.status === "na") continue;
    const next =
      i.status === "implemented" || i.status === "partial"
        ? i.status
        : "not_implemented";
    const cur = byControl.get(i.universalControlId);
    if (!cur || rank[next] < rank[cur]) {
      byControl.set(i.universalControlId, next);
    }
  }
  let implemented = 0;
  let partial = 0;
  let notImplemented = 0;
  for (const s of byControl.values()) {
    if (s === "implemented") implemented += 1;
    else if (s === "partial") partial += 1;
    else notImplemented += 1;
  }
  const controlStatus = {
    implemented,
    partial,
    notImplemented,
    total: byControl.size,
  };

  // Heat map from open controls.
  const grid = buildHeatMap(
    openItems.map((i) => ({
      controlTitle: i.control.title,
      riskWeight: i.control.riskWeight,
      status: i.status === "not_implemented" ? "not_implemented" : "partial",
    })),
  );
  const cells: DashboardData["heat"]["cells"] = {};
  for (const likelihood of LEVELS) {
    for (const impact of IMPACTS) {
      const key = `${likelihood}:${impact}`;
      const controls = grid[key] ?? [];
      cells[key] = {
        tone: controls.length ? riskZone(likelihood, impact) : "none",
        count: controls.length,
      };
    }
  }

  // Frameworks (ordered), from the latest assessment's scores. SEBI CSCRF is a
  // standalone product with its own workspace, so it's excluded from Mission
  // Control's all-frameworks view (still shown if explicitly selected).
  const frameworks = (latest?.frameworkScores ?? [])
    .map((fs) => ({
      key: fs.framework.key,
      name: fs.framework.name,
      score: fs.score,
    }))
    .filter((f) =>
      framework === "all"
        ? // SEBI CSCRF and ISO 27001 are standalone workspaces — keep both out
          // of Mission Control's combined view (still shown if selected).
          f.key !== "sebi_cscrf" && f.key !== "iso_27001"
        : f.key === framework,
    )
    .sort(
      (a, b) =>
        (FRAMEWORK_ORDER.indexOf(a.key) + 1 || 99) -
        (FRAMEWORK_ORDER.indexOf(b.key) + 1 || 99),
    );

  // Compliance journey.
  const closed =
    remediationCounts.find((r) => r.status === "closed")?._count._all ?? 0;
  const anyRemediation = remediationCounts.reduce(
    (n, r) => n + r._count._all,
    0,
  );
  const readiness = latest?.readinessScore ?? 0;
  // "Done" means finished, not merely started: an assessment counts once it
  // has been completed (submitted and approved), and the gap analysis follows
  // from a completed assessment — otherwise a 3%-answered assessment showed
  // Assessment and Gap Analysis as "completed".
  const assessmentCompleted = assessments.some((a) => a.status === "completed");
  const done = {
    profile: profileCount > 0,
    assessment: assessmentCompleted,
    gap: assessmentCompleted && items.length > 0,
    actionPlan: anyRemediation > 0,
    remediation: closed > 0,
    certification: readiness >= 80,
  };
  const order: { label: string; done: boolean }[] = [
    { label: "Profile", done: done.profile },
    { label: "Assessment", done: done.assessment },
    { label: "Gap Analysis", done: done.gap },
    { label: "Action Plan", done: done.actionPlan },
    { label: "Remediation", done: done.remediation },
    { label: "Certification", done: done.certification },
  ];
  const firstTodo = order.findIndex((s) => !s.done);
  const journey: JourneyStep[] = order.map((s, i) => ({
    label: s.label,
    state: s.done ? "done" : i === firstTodo ? "current" : "todo",
  }));

  return {
    hasAssessment: !!latest,
    latestId: latest?.id ?? null,
    kpis: {
      readiness,
      openGaps,
      highRisk,
      timelineDays: latest?.estimatedDays ?? null,
    },
    controlStatus,
    trend,
    frameworks,
    heat: { rows: LEVELS, cols: IMPACTS, cells },
    journey,
  };
}
