import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { loadEngineControls } from "@/lib/compliance/engine";
import { computeBlocked } from "@/lib/assessment";
import type { EngineItem } from "@/lib/assessment";
import { assignControlTiers } from "./roadmap";
import { getRegWatchAlert } from "@/lib/compliance/regwatch";
import { getDsrCounts } from "@/lib/dsr/queries";
import { getIncidentCounts } from "@/lib/incident/queries";
import { getConsentGapCount } from "@/lib/consent/queries";
import { getDpaGapCount } from "@/lib/processor/queries";
import { getRetentionOverdueCounts } from "@/lib/governance/retention-queries";
import { getSdfCadenceStatus } from "@/lib/governance/sdf-queries";
import { getOrgActionPlan } from "@/lib/compliance/action-center";
import type { ItemStatus } from "@prisma/client";

/**
 * Sprint 23 "Vanta Experience Layer" — readiness-centric aggregations over data
 * that already exists (assessments, items, evidence, remediation, approvals,
 * reg-watch). No new Prisma models: every function here is a pure read rollup.
 */

// ── Program readiness ────────────────────────────────────────────────
export type ProgramReadiness = {
  percent: number;
  controlsTotal: number;
  controlsRemaining: number;
  tasksAssigned: number;
  daysToTarget: number | null;
};

const OPEN_STATUSES: ItemStatus[] = ["not_implemented", "partial"];

/** Latest assessment + control rollup for the Mission Control hero. */
export async function getProgramReadiness(
  orgId: string,
): Promise<ProgramReadiness> {
  const latest = await prisma.assessment.findFirst({
    where: { orgId, frameworkIds: { has: "dpdp" } },
    orderBy: { createdAt: "desc" },
    select: { id: true, readinessScore: true, estimatedDays: true },
  });

  if (!latest) {
    return {
      percent: 0,
      controlsTotal: 0,
      controlsRemaining: 0,
      tasksAssigned: 0,
      daysToTarget: null,
    };
  }

  const [items, tasksAssigned] = await Promise.all([
    prisma.assessmentItem.findMany({
      where: { assessmentId: latest.id, applicable: true },
      select: { status: true, universalControlId: true },
    }),
    prisma.remediationTask.count({
      where: { orgId, status: { not: "closed" } },
    }),
  ]);

  // Collapse question-level items to control-level status.
  const open = new Set<string>();
  const all = new Set<string>();
  for (const i of items) {
    all.add(i.universalControlId);
    if (OPEN_STATUSES.includes(i.status)) open.add(i.universalControlId);
  }

  return {
    percent: latest.readinessScore,
    controlsTotal: all.size,
    controlsRemaining: open.size,
    tasksAssigned,
    daysToTarget: latest.estimatedDays,
  };
}

// ── Today's priorities ───────────────────────────────────────────────
export type Priority = {
  id: string;
  label: string;
  kind:
    | "assessment"
    | "remediation"
    | "approval"
    | "regulatory"
    | "dsr"
    | "incident"
    | "consent"
    | "dpa"
    | "retention"
    | "sdf";
  href: string;
};

/** Top-N actionable items merged across the program. */
export async function getTodaysPriorities(
  orgId: string,
  n = 5,
): Promise<Priority[]> {
  const out: Priority[] = [];

  const latest = await prisma.assessment.findFirst({
    where: { orgId, frameworkIds: { has: "dpdp" } },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });

  if (!latest) {
    return [
      {
        id: "first-assessment",
        label: "Run your first assessment",
        kind: "assessment",
        href: "/compliance/new",
      },
    ];
  }

  const [
    dueTasks,
    pendingApprovals,
    reg,
    dsr,
    incident,
    consentGaps,
    dpaGaps,
    retention,
    sdf,
  ] = await Promise.all([
    prisma.remediationTask.findMany({
      where: { orgId, status: { not: "closed" } },
      orderBy: [{ dueDate: "asc" }, { priority: "desc" }],
      take: n,
      select: { id: true, title: true },
    }),
    prisma.approvalRequest.count({
      where: { status: "pending", workflow: { orgId } },
    }),
    getRegWatchAlert(orgId),
    getDsrCounts(orgId),
    getIncidentCounts(orgId),
    getConsentGapCount(orgId),
    getDpaGapCount(orgId),
    getRetentionOverdueCounts(orgId),
    getSdfCadenceStatus(orgId),
  ]);

  if (dpaGaps > 0) {
    out.push({
      id: "dpa-gaps",
      label: `${dpaGaps} processor ${dpaGaps === 1 ? "DPA needs" : "DPAs need"} attention`,
      kind: "dpa",
      href: "/governance/processors",
    });
  }
  if (consentGaps > 0) {
    out.push({
      id: "consent-gaps",
      label: `${consentGaps} required-consent ${consentGaps === 1 ? "gap" : "gaps"} to resolve`,
      kind: "consent",
      href: "/governance/consent",
    });
  }
  if (incident.overdue > 0) {
    out.push({
      id: "incident-overdue",
      label: `${incident.overdue} breach ${incident.overdue === 1 ? "notification is" : "notifications are"} overdue`,
      kind: "incident",
      href: "/governance/incidents",
    });
  }
  if (dsr.overdue > 0) {
    out.push({
      id: "dsr-overdue",
      label: `${dsr.overdue} data-principal ${dsr.overdue === 1 ? "request is" : "requests are"} overdue`,
      kind: "dsr",
      href: "/governance/dpr",
    });
  }
  if (retention.overdue > 0) {
    out.push({
      id: "retention-overdue",
      label: `${retention.overdue} data ${retention.overdue === 1 ? "store is" : "stores are"} overdue for erasure`,
      kind: "retention",
      href: "/governance/retention",
    });
  }
  // S47-1: enforce the Sec.10(2)(b)(c) periodic obligations for classified SDFs.
  if (sdf.enforced) {
    if (sdf.dpia.state === "overdue") {
      out.push({
        id: "sdf-dpia-overdue",
        label: `Periodic DPIA overdue by ${sdf.dpia.overdueByDays} ${sdf.dpia.overdueByDays === 1 ? "day" : "days"} (Sec.10)`,
        kind: "sdf",
        href: "/governance/sdf",
      });
    } else if (sdf.dpia.state === "never") {
      out.push({
        id: "sdf-dpia-never",
        label: "Conduct the first periodic DPIA (Sec.10)",
        kind: "sdf",
        href: "/governance/sdf",
      });
    }
    if (sdf.audit.state === "overdue") {
      out.push({
        id: "sdf-audit-overdue",
        label: `Independent data audit overdue by ${sdf.audit.overdueByDays} ${sdf.audit.overdueByDays === 1 ? "day" : "days"} (Sec.10)`,
        kind: "sdf",
        href: "/governance/sdf",
      });
    } else if (sdf.audit.state === "never") {
      out.push({
        id: "sdf-audit-never",
        label: "Commission the first independent data audit (Sec.10)",
        kind: "sdf",
        href: "/governance/sdf",
      });
    }
  }

  for (const t of dueTasks) {
    out.push({
      id: `task-${t.id}`,
      label: t.title,
      kind: "remediation",
      href: "/action-center",
    });
  }
  // Nothing accepted yet, but the gap analysis has produced a plan: surface it
  // here so Mission Control never says "nothing needs attention" beside
  // hundreds of open gaps.
  if (dueTasks.length === 0) {
    const plan = await getOrgActionPlan(orgId);
    if (plan.counts.total > 0) {
      out.push({
        id: "plan-pending",
        label: `${plan.counts.total} action-plan item${plan.counts.total === 1 ? "" : "s"} await acceptance (${plan.counts.critical} critical)`,
        kind: "remediation",
        href: "/action-center",
      });
    }
  }
  if (pendingApprovals > 0) {
    out.push({
      id: "approvals",
      label: `${pendingApprovals} ${pendingApprovals === 1 ? "policy" : "policies"} awaiting approval`,
      kind: "approval",
      href: "/approvals",
    });
  }
  if (reg.newSinceLastAssessment > 0) {
    out.push({
      id: "regwatch",
      label: `Review ${reg.newSinceLastAssessment} new regulatory ${reg.newSinceLastAssessment === 1 ? "update" : "updates"}`,
      kind: "regulatory",
      href: "/governance/regulatory",
    });
  }

  return out.slice(0, n);
}

// ── Control health ───────────────────────────────────────────────────
export type ControlHealthStatus = "healthy" | "warning" | "critical";
export type ControlHealth = {
  controlId: string;
  code: string;
  title: string;
  status: ControlHealthStatus;
  reason: string;
};

/**
 * Per-control health derived on read: any not-implemented item → critical;
 * any partial, or implemented-without-evidence → warning; otherwise healthy.
 */
/**
 * The assessment that best represents the org's live program — the most
 * *progressed* one (weighted by implemented/partial items), not merely the
 * newest. A freshly-created (empty) framework assessment must not make the
 * monitoring board read all-critical when a mature program exists.
 */
export async function getPrimaryAssessmentId(
  orgId: string,
  framework = "dpdp",
): Promise<string | null> {
  // Standalone frameworks (e.g. SEBI CSCRF) have their own workspace + health
  // view, so the core monitoring board resolves the DPDP program by default.
  const assessments = await prisma.assessment.findMany({
    where: {
      orgId,
      ...(framework ? { frameworkIds: { has: framework } } : {}),
    },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });
  if (assessments.length === 0) return null;
  if (assessments.length === 1) return assessments[0].id;

  // Single grouped query over ALL candidate assessments (was N+1: one groupBy
  // per assessment). Score = 2×implemented + 1×partial, aggregated in JS.
  const groups = await prisma.assessmentItem.groupBy({
    by: ["assessmentId", "status"],
    where: {
      assessmentId: { in: assessments.map((a) => a.id) },
      applicable: true,
    },
    _count: true,
  });
  const scoreById = new Map<string, number>();
  for (const g of groups) {
    const inc =
      g.status === "implemented"
        ? 2 * g._count
        : g.status === "partial"
          ? g._count
          : 0;
    if (inc)
      scoreById.set(g.assessmentId, (scoreById.get(g.assessmentId) ?? 0) + inc);
  }
  // Preserve createdAt-desc order so score ties resolve to the newest.
  const scored = assessments.map((a) => ({
    id: a.id,
    score: scoreById.get(a.id) ?? 0,
  }));
  scored.sort((x, y) => y.score - x.score);
  // If nothing has progressed anywhere, fall back to the newest.
  return scored[0].score > 0 ? scored[0].id : assessments[0].id;
}

// Request-deduped: the portfolio/hub rollups call this for the same org via both
// getGovernanceHub and getTrustScoreForOrg — cache() collapses that to one query.
export const getControlHealth = cache(getControlHealthImpl);

async function getControlHealthImpl(orgId: string): Promise<ControlHealth[]> {
  const primaryId = await getPrimaryAssessmentId(orgId);
  if (!primaryId) return [];

  const items = await prisma.assessmentItem.findMany({
    where: { assessmentId: primaryId, applicable: true },
    select: {
      status: true,
      universalControlId: true,
      control: { select: { code: true, title: true } },
      _count: { select: { evidence: true } },
    },
  });

  type Agg = {
    code: string;
    title: string;
    hasOpen: boolean;
    hasPartial: boolean;
    implementedNoEvidence: boolean;
  };
  const byControl = new Map<string, Agg>();
  for (const i of items) {
    const a = byControl.get(i.universalControlId) ?? {
      code: i.control.code,
      title: i.control.title,
      hasOpen: false,
      hasPartial: false,
      implementedNoEvidence: false,
    };
    if (i.status === "not_implemented") a.hasOpen = true;
    if (i.status === "partial") a.hasPartial = true;
    if (i.status === "implemented" && i._count.evidence === 0)
      a.implementedNoEvidence = true;
    byControl.set(i.universalControlId, a);
  }

  const out: ControlHealth[] = [];
  for (const [controlId, a] of byControl) {
    let status: ControlHealthStatus = "healthy";
    let reason = "Implemented with evidence";
    if (a.hasOpen) {
      status = "critical";
      reason = "Control not implemented";
    } else if (a.hasPartial) {
      status = "warning";
      reason = "Partially implemented";
    } else if (a.implementedNoEvidence) {
      status = "warning";
      reason = "Implemented but missing evidence";
    }
    out.push({ controlId, code: a.code, title: a.title, status, reason });
  }
  return out.sort((x, y) => x.code.localeCompare(y.code));
}

// ── Program health (executive 🟢/🟡/🔴) ──────────────────────────────
export type ProgramHealth = {
  status: "healthy" | "attention" | "critical";
  reason: string;
};

/** Single executive rollup of control health + overdue tasks. */
export async function getProgramHealth(orgId: string): Promise<ProgramHealth> {
  const [health, overdue, dsr, incident, consentGaps, dpaGaps, retention, sdf] =
    await Promise.all([
      getControlHealth(orgId),
      prisma.remediationTask.count({
        where: {
          orgId,
          status: { not: "closed" },
          dueDate: { lt: new Date() },
        },
      }),
      getDsrCounts(orgId),
      getIncidentCounts(orgId),
      getConsentGapCount(orgId),
      getDpaGapCount(orgId),
      getRetentionOverdueCounts(orgId),
      getSdfCadenceStatus(orgId),
    ]);

  const critical = health.filter((c) => c.status === "critical").length;
  const warning = health.filter((c) => c.status === "warning").length;

  if (
    critical > 0 ||
    overdue > 0 ||
    dsr.overdue > 0 ||
    incident.overdue > 0 ||
    retention.overdue > 0 ||
    sdf.anyOverdue
  ) {
    const bits: string[] = [];
    if (critical > 0) bits.push(`${critical} critical control(s)`);
    if (overdue > 0) bits.push(`${overdue} overdue task(s)`);
    if (dsr.overdue > 0) bits.push(`${dsr.overdue} overdue request(s)`);
    if (incident.overdue > 0)
      bits.push(`${incident.overdue} overdue breach notice(s)`);
    if (retention.overdue > 0)
      bits.push(`${retention.overdue} overdue erasure(s)`);
    if (sdf.dpiaOverdue) bits.push("periodic DPIA overdue");
    if (sdf.auditOverdue) bits.push("independent audit overdue");
    return { status: "critical", reason: bits.join(" · ") };
  }
  if (warning > 0 || consentGaps > 0 || dpaGaps > 0 || retention.dueSoon > 0) {
    const bits: string[] = [];
    if (warning > 0) bits.push(`${warning} control(s) need attention`);
    if (consentGaps > 0) bits.push(`${consentGaps} required-consent gap(s)`);
    if (dpaGaps > 0) bits.push(`${dpaGaps} processor DPA gap(s)`);
    if (retention.dueSoon > 0)
      bits.push(`${retention.dueSoon} erasure(s) due soon`);
    return { status: "attention", reason: bits.join(" · ") };
  }
  return { status: "healthy", reason: "All controls healthy" };
}

// ── My Work ──────────────────────────────────────────────────────────
export type MyWork = {
  assigned: number;
  overdue: number;
  reviewPending: number;
};

/**
 * The "what do I need to do today?" widget for Controls Center.
 * assigned/overdue = open remediation tasks assigned to the user;
 * reviewPending = approval requests awaiting decision in the org.
 */
export async function getMyWork(
  userId: string,
  orgId: string,
): Promise<MyWork> {
  const [assigned, overdue, reviewPending] = await Promise.all([
    prisma.remediationTask.count({
      where: { orgId, assignedToUserId: userId, status: { not: "closed" } },
    }),
    prisma.remediationTask.count({
      where: {
        orgId,
        assignedToUserId: userId,
        status: { not: "closed" },
        dueDate: { lt: new Date() },
      },
    }),
    prisma.approvalRequest.count({
      where: { status: "pending", workflow: { orgId } },
    }),
  ]);
  return { assigned, overdue, reviewPending };
}

// ── Controls board (Controls Center) ─────────────────────────────────
export type ControlCardStatus = "implemented" | "in_progress" | "not_started";
export type ControlCard = {
  controlId: string;
  code: string;
  title: string;
  category: string;
  status: ControlCardStatus;
  hasEvidence: boolean;
  frameworks: string[];
  owner: string | null;
  reviewer: string | null;
  lastReviewed: string | null;
  /** A prerequisite control is unmet — this control can't be progressed yet. */
  blocked: boolean;
  /** Codes of the unmet prerequisite controls (for the drawer's "finish X first"). */
  blockedByCodes: string[];
  /** Applicable questions on the control and how many have been answered. */
  questionsTotal: number;
  questionsAnswered: number;
  /** Dependency-chain depth (0 = no prerequisites) — the roadmap phase. */
  tier: number;
};

/**
 * Control-level board for the Controls Center, rolled up from the org's latest
 * assessment items. `framework` (a framework key) optionally scopes the board.
 */
export async function getControlsBoard(
  orgId: string,
  framework?: string,
  /** Pass the latest assessment id to skip the framework-filtered lookup and
   *  ensure controls always render when the user's completed assessment uses a
   *  different framework than the page's default (e.g. ISO-27001 instead of DPDP). */
  assessmentId?: string | null,
): Promise<ControlCard[]> {
  let latest = assessmentId ? { id: assessmentId } : null;
  if (!latest) {
    latest = await prisma.assessment.findFirst({
      where: {
        orgId,
        ...(framework ? { frameworkIds: { has: framework } } : {}),
      },
      orderBy: { createdAt: "desc" },
      select: { id: true },
    });
  }
  // If still no matching assessment, try the most recent assessment of any
  // framework as a fallback so the board never shows an empty state when the
  // user has completed an assessment under a different framework.
  if (!latest) {
    latest = await prisma.assessment.findFirst({
      where: { orgId },
      orderBy: { createdAt: "desc" },
      select: { id: true },
    });
  }
  if (!latest) return [];

  const [items, ownership] = await Promise.all([
    prisma.assessmentItem.findMany({
      where: { assessmentId: latest.id, applicable: true },
      select: {
        status: true,
        owner: true,
        universalControlId: true,
        _count: { select: { evidence: true } },
        control: {
          select: {
            code: true,
            title: true,
            category: true,
            owner: true,
            mappings: { select: { framework: { select: { key: true } } } },
          },
        },
      },
    }),
    prisma.controlOwnership.findMany({ where: { orgId } }),
  ]);
  const ownByControl = new Map(ownership.map((o) => [o.controlId, o]));

  type Agg = {
    code: string;
    title: string;
    category: string;
    owner: string | null;
    frameworks: Set<string>;
    hasEvidence: boolean;
    hasOpen: boolean;
    hasPartial: boolean;
    allImplemented: boolean;
    questionsTotal: number;
    questionsAnswered: number;
  };
  const byControl = new Map<string, Agg>();
  for (const i of items) {
    const a = byControl.get(i.universalControlId) ?? {
      code: i.control.code,
      title: i.control.title,
      category: i.control.category,
      owner: i.owner ?? i.control.owner ?? null,
      frameworks: new Set<string>(),
      hasEvidence: false,
      hasOpen: false,
      hasPartial: false,
      allImplemented: true,
      questionsTotal: 0,
      questionsAnswered: 0,
    };
    for (const m of i.control.mappings) a.frameworks.add(m.framework.key);
    if (i._count.evidence > 0) a.hasEvidence = true;
    if (i.status === "not_implemented") a.hasOpen = true;
    if (i.status === "partial") a.hasPartial = true;
    if (i.status !== "implemented" && i.status !== "na")
      a.allImplemented = false;
    a.questionsTotal += 1;
    // "Answered" = the user has responded at all (anything but the default).
    if (i.status !== "not_implemented") a.questionsAnswered += 1;
    byControl.set(i.universalControlId, a);
  }

  // Dependency-blocked state: a control is blocked when a prerequisite control
  // is unmet. Computed over the whole assessment so prereq scoring is correct.
  const engineControls = (await loadEngineControls()).filter((c) =>
    byControl.has(c.id),
  );
  const engineItems: EngineItem[] = items.map((i) => ({
    controlId: i.universalControlId,
    status: i.status,
    applicable: true,
  }));
  const blockedMap = computeBlocked(engineControls, engineItems);
  // Dependency-tier phasing for the roadmap view (by control code).
  const tierByCode = assignControlTiers(
    Object.fromEntries(engineControls.map((c) => [c.code, c.dependsOn])),
  );

  const cards: ControlCard[] = [];
  for (const [controlId, a] of byControl) {
    if (framework && !a.frameworks.has(framework)) continue;
    const status: ControlCardStatus = a.hasOpen
      ? "not_started"
      : a.hasPartial || !a.allImplemented
        ? "in_progress"
        : "implemented";
    const own = ownByControl.get(controlId);
    const blk = blockedMap.get(controlId);
    cards.push({
      controlId,
      code: a.code,
      title: a.title,
      category: a.category,
      status,
      hasEvidence: a.hasEvidence,
      frameworks: [...a.frameworks].sort(),
      owner: own?.ownerLabel ?? a.owner,
      reviewer: own?.reviewerLabel ?? null,
      lastReviewed: own?.lastReviewedAt
        ? own.lastReviewedAt.toISOString().slice(0, 10)
        : null,
      blocked: blk?.blocked ?? false,
      blockedByCodes: blk?.blockedBy ?? [],
      questionsTotal: a.questionsTotal,
      questionsAnswered: a.questionsAnswered,
      tier: tierByCode[a.code] ?? 0,
    });
  }
  return cards.sort((x, y) => x.code.localeCompare(y.code));
}

// ── Readiness timeline ───────────────────────────────────────────────
export type TimelineMilestone = {
  label: string;
  state: "done" | "current" | "todo";
};

/** Ordered program milestones for the Timeline primitive. */
export async function getReadinessTimeline(
  orgId: string,
): Promise<TimelineMilestone[]> {
  const [profileCount, assessments, remediation, latest] = await Promise.all([
    prisma.companyProfile.count({ where: { orgId } }),
    prisma.assessment.count({ where: { orgId } }),
    prisma.remediationTask.groupBy({
      by: ["status"],
      where: { orgId },
      _count: { _all: true },
    }),
    prisma.assessment.findFirst({
      where: { orgId },
      orderBy: { createdAt: "desc" },
      select: { readinessScore: true },
    }),
  ]);

  const anyRemediation = remediation.reduce((n, r) => n + r._count._all, 0);
  const closed =
    remediation.find((r) => r.status === "closed")?._count._all ?? 0;
  const readiness = latest?.readinessScore ?? 0;

  const steps: { label: string; done: boolean }[] = [
    { label: "Profile", done: profileCount > 0 },
    { label: "Assessment", done: assessments > 0 },
    { label: "Action Plan", done: anyRemediation > 0 },
    { label: "Remediation", done: closed > 0 },
    { label: "Audit Ready", done: readiness >= 80 },
  ];
  const firstTodo = steps.findIndex((s) => !s.done);
  return steps.map((s, i) => ({
    label: s.label,
    state: s.done ? "done" : i === firstTodo ? "current" : "todo",
  }));
}
