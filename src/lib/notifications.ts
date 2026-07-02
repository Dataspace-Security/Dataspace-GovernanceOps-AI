import { prisma } from "@/lib/prisma";
import type { Role } from "@prisma/client";
import { overdueObligations } from "@/lib/sebi/obligations";
import { isReCategory, type SebiReCategory } from "@/lib/sebi/profile";
import {
  SUBMISSION_KIND_LABEL,
  type SubmissionKind,
} from "@/lib/sebi/submissions";
import { vaptDeadlines } from "@/lib/sebi/vapt";
import { cyberAuditDeadlines } from "@/lib/sebi/cyber-audit";

export type NotifType =
  | "assessmentDue"
  | "policyApproval"
  | "regulatory"
  | "dsrOverdue"
  | "incidentOverdue"
  | "dpaExpiring"
  | "sebiObligationOverdue"
  | "sebiSubmissionOverdue"
  | "sebiVaptOverdue"
  | "sebiCyberAuditOverdue";

export type Notification = {
  id: string;
  type: NotifType;
  title: string;
  timestamp: string; // YYYY-MM-DD
  href: string;
  client?: string; // set for consultants aggregating across engagements
};

/**
 * Which org ids a user's notifications span. Consultants/Super-Admins roll up
 * their engagement orgs (+ their own); everyone else sees only their own org.
 * Pure — isolation is guaranteed by what `engagementOrgIds` contains.
 */
export function orgScope(
  role: Role,
  ownOrgId: string | null,
  engagementOrgIds: string[],
): string[] {
  const base = ownOrgId ? [ownOrgId] : [];
  if (role === "CONSULTANT" || role === "SUPER_ADMIN") {
    return [...new Set([...base, ...engagementOrgIds])];
  }
  return base;
}

/** Sort newest-first and cap. Pure. */
export function mergeNotifications(
  items: Notification[],
  limit = 12,
): Notification[] {
  return [...items]
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    .slice(0, limit);
}

const TYPE_HREF: Record<NotifType, string> = {
  assessmentDue: "/action-center",
  policyApproval: "/approvals",
  regulatory: "/governance/regulatory",
  dsrOverdue: "/governance/dpr",
  incidentOverdue: "/governance/incidents",
  dpaExpiring: "/governance/processors",
  sebiObligationOverdue: "/sebi/obligations",
  sebiSubmissionOverdue: "/sebi/submissions",
  sebiVaptOverdue: "/sebi/vapt",
  sebiCyberAuditOverdue: "/sebi/cyber-audit",
};

/** Derive-on-read notifications for a user (no Notification model). */
export async function getNotifications(user: {
  id: string;
  role: Role;
  orgId: string | null;
}): Promise<Notification[]> {
  const engagements =
    user.role === "CONSULTANT" || user.role === "SUPER_ADMIN"
      ? await prisma.clientEngagement.findMany({
          where:
            user.role === "SUPER_ADMIN" ? {} : { consultantUserId: user.id },
          select: { clientOrgId: true },
        })
      : [];
  const orgIds = orgScope(
    user.role,
    user.orgId,
    engagements.map((e) => e.clientOrgId),
  );
  if (orgIds.length === 0) return [];

  const multiOrg = orgIds.length > 1;
  const orgs = await prisma.organization.findMany({
    where: { id: { in: orgIds } },
    select: { id: true, name: true },
  });
  const orgName = new Map(orgs.map((o) => [o.id, o.name]));
  const label = (orgId: string) =>
    multiOrg ? (orgName.get(orgId) ?? undefined) : undefined;
  const now = new Date();

  // Org frameworks → which regulatory updates are relevant.
  const assessments = await prisma.assessment.findMany({
    where: { orgId: { in: orgIds } },
    select: { frameworkIds: true },
  });
  const frameworkKeys = [
    ...new Set(assessments.flatMap((a) => a.frameworkIds)),
  ];

  const [
    dueTasks,
    approvals,
    regUpdates,
    acks,
    overdueDsr,
    overdueIncidents,
    expiringDpas,
    sebiRecords,
    sebiProfiles,
    overdueSubs,
    sebiVapts,
    sebiAudits,
  ] = await Promise.all([
    prisma.taskAssignment.findMany({
      where: { orgId: { in: orgIds }, dueDate: { lt: now } },
      select: { id: true, orgId: true, kind: true, dueDate: true },
      take: 30,
    }),
    prisma.approvalRequest.findMany({
      where: { status: "pending", workflow: { orgId: { in: orgIds } } },
      select: {
        id: true,
        createdAt: true,
        workflow: { select: { orgId: true } },
      },
      take: 30,
    }),
    frameworkKeys.length
      ? prisma.regulatoryUpdate.findMany({
          where: { status: "new", framework: { key: { in: frameworkKeys } } },
          select: { id: true, title: true, publishedAt: true },
          take: 10,
        })
      : [],
    prisma.regulatoryUpdateAck.findMany({
      where: { orgId: { in: orgIds } },
      select: { updateId: true },
    }),
    prisma.dsrRequest.findMany({
      where: {
        orgId: { in: orgIds },
        closedAt: null,
        slaDueAt: { lt: now },
      },
      select: {
        id: true,
        orgId: true,
        type: true,
        slaDueAt: true,
        dpbEscalatedAt: true,
      },
      take: 30,
    }),
    prisma.incident.findMany({
      where: {
        orgId: { in: orgIds },
        status: { not: "closed" },
        boardNotifiedAt: null,
        discoveredAt: { lt: new Date(now.getTime() - 72 * 60 * 60 * 1000) },
      },
      select: { id: true, orgId: true, title: true },
      take: 30,
    }),
    prisma.vendorDpa.findMany({
      where: {
        orgId: { in: orgIds },
        status: "signed",
        expiryDate: {
          not: null,
          lt: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000),
        },
      },
      select: {
        id: true,
        orgId: true,
        expiryDate: true,
        vendor: { select: { name: true } },
      },
      take: 30,
    }),
    // Completed SEBI obligation records — overdue ones (next due past) escalate.
    prisma.sebiObligationRecord.findMany({
      where: { orgId: { in: orgIds }, lastCompletedAt: { not: null } },
      select: { orgId: true, obligationKey: true, lastCompletedAt: true },
    }),
    prisma.sebiProfile.findMany({
      where: { orgId: { in: orgIds } },
      select: { orgId: true, reCategory: true },
    }),
    // SEBI submissions past due and still pending → escalate.
    prisma.sebiSubmission.findMany({
      where: {
        orgId: { in: orgIds },
        status: "pending",
        dueAt: { not: null, lt: now },
      },
      select: { id: true, orgId: true, kind: true, periodLabel: true },
      take: 50,
    }),
    // Open VAPT + cyber-audit engagements — overdue Table-19/22 deadlines escalate.
    prisma.sebiVaptEngagement.findMany({
      where: { orgId: { in: orgIds }, status: { not: "closed" } },
      take: 50,
    }),
    prisma.sebiCyberAudit.findMany({
      where: { orgId: { in: orgIds }, status: { not: "closed" } },
      take: 50,
    }),
  ]);
  const ackedUpdateIds = new Set(acks.map((a) => a.updateId));

  const items: Notification[] = [];
  for (const t of dueTasks) {
    items.push({
      id: `task-${t.id}`,
      type: "assessmentDue",
      title: "Assessment task due",
      timestamp: (t.dueDate ?? now).toISOString().slice(0, 10),
      href: TYPE_HREF.assessmentDue,
      client: label(t.orgId),
    });
  }
  for (const a of approvals) {
    items.push({
      id: `appr-${a.id}`,
      type: "policyApproval",
      title: "Policy awaiting approval",
      timestamp: a.createdAt.toISOString().slice(0, 10),
      href: TYPE_HREF.policyApproval,
      client: label(a.workflow.orgId),
    });
  }
  for (const u of regUpdates) {
    if (ackedUpdateIds.has(u.id)) continue;
    items.push({
      id: `reg-${u.id}`,
      type: "regulatory",
      title: u.title,
      timestamp: u.publishedAt.toISOString().slice(0, 10),
      href: TYPE_HREF.regulatory,
    });
  }

  for (const d of overdueDsr) {
    items.push({
      id: `dsr-${d.id}`,
      type: "dsrOverdue",
      // S46-3: an exhausted grievance carries the §13 next step in its title.
      title:
        d.type === "grievance" && !d.dpbEscalatedAt
          ? "grievance overdue — record DPB escalation"
          : `${d.type.replace("_", " ")} request overdue`,
      timestamp: d.slaDueAt.toISOString().slice(0, 10),
      href: TYPE_HREF.dsrOverdue,
      client: label(d.orgId),
    });
  }
  for (const i of overdueIncidents) {
    items.push({
      id: `inc-${i.id}`,
      type: "incidentOverdue",
      title: `Breach notice overdue: ${i.title}`,
      timestamp: now.toISOString().slice(0, 10),
      href: TYPE_HREF.incidentOverdue,
      client: label(i.orgId),
    });
  }
  for (const d of expiringDpas) {
    items.push({
      id: `dpa-${d.id}`,
      type: "dpaExpiring",
      title: `DPA expiring: ${d.vendor.name}`,
      timestamp: (d.expiryDate ?? now).toISOString().slice(0, 10),
      href: TYPE_HREF.dpaExpiring,
      client: label(d.orgId),
    });
  }

  // SEBI obligations overdue, per org, scoped + cadenced to its RE category.
  const categoryByOrg = new Map<string, SebiReCategory>(
    sebiProfiles
      .filter((p) => isReCategory(p.reCategory))
      .map((p) => [p.orgId, p.reCategory as SebiReCategory]),
  );
  const recordsByOrg = new Map<
    string,
    { obligationKey: string; lastCompletedAt: Date | null }[]
  >();
  for (const rec of sebiRecords) {
    const list = recordsByOrg.get(rec.orgId) ?? [];
    list.push({
      obligationKey: rec.obligationKey,
      lastCompletedAt: rec.lastCompletedAt,
    });
    recordsByOrg.set(rec.orgId, list);
  }
  for (const [recOrgId, recs] of recordsByOrg) {
    const category = categoryByOrg.get(recOrgId) ?? "mii";
    for (const o of overdueObligations(recs, category, now)) {
      items.push({
        id: `sebi-ob-${recOrgId}-${o.key}`,
        type: "sebiObligationOverdue",
        title: `SEBI obligation overdue: ${o.title}`,
        timestamp: o.dueAt.toISOString().slice(0, 10),
        href: TYPE_HREF.sebiObligationOverdue,
        client: label(recOrgId),
      });
    }
  }

  // SEBI statutory submissions past due and still pending.
  for (const sub of overdueSubs) {
    items.push({
      id: `sebi-sub-${sub.id}`,
      type: "sebiSubmissionOverdue",
      title: `SEBI submission overdue: ${SUBMISSION_KIND_LABEL[sub.kind as SubmissionKind]} (${sub.periodLabel})`,
      timestamp: now.toISOString().slice(0, 10),
      href: TYPE_HREF.sebiSubmissionOverdue,
      client: label(sub.orgId),
    });
  }

  // Overdue VAPT (Table-19) and cyber-audit (Table-22) statutory deadlines.
  for (const v of sebiVapts) {
    const overdueDl = vaptDeadlines(
      {
        completedAt: v.completedAt,
        reportSubmittedAt: v.reportSubmittedAt,
        revalidatedAt: v.revalidatedAt,
        open: {
          critical: v.openCritical,
          high: v.openHigh,
          medium: v.openMedium,
          low: v.openLow,
        },
      },
      now,
    ).filter((d) => d.state === "overdue");
    for (const d of overdueDl) {
      items.push({
        id: `sebi-vapt-${v.id}-${d.label}`,
        type: "sebiVaptOverdue",
        title: `${d.label} overdue: ${v.title}`,
        timestamp: d.dueAt.toISOString().slice(0, 10),
        href: TYPE_HREF.sebiVaptOverdue,
        client: label(v.orgId),
      });
    }
  }
  for (const a of sebiAudits) {
    const overdueDl = cyberAuditDeadlines(
      {
        completedAt: a.completedAt,
        reportSubmittedAt: a.reportSubmittedAt,
        followOnAuditAt: a.followOnAuditAt,
        open: {
          critical: a.openCritical,
          high: a.openHigh,
          medium: a.openMedium,
          low: a.openLow,
        },
      },
      now,
    ).filter((d) => d.state === "overdue");
    for (const d of overdueDl) {
      items.push({
        id: `sebi-ca-${a.id}-${d.label}`,
        type: "sebiCyberAuditOverdue",
        title: `${d.label} overdue: ${a.title}`,
        timestamp: d.dueAt.toISOString().slice(0, 10),
        href: TYPE_HREF.sebiCyberAuditOverdue,
        client: label(a.orgId),
      });
    }
  }

  return mergeNotifications(items);
}
