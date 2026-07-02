import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import type { Role } from "@prisma/client";
import { canAccessClient, isConsultant } from "@/lib/consultant-rbac";

export { canAccessClient, isConsultant };

/** Require a consultant (or super admin); else redirect to the dashboard. */
export async function requireConsultant() {
  const user = await requireUser();
  if (!isConsultant(user.role)) {
    const locale = await getLocale();
    redirect(`/${locale}/dashboard`);
  }
  return user;
}

/** The consultant's client engagements with each client's latest readiness. */
export async function listClients(consultantUserId: string, role: Role) {
  const engagements =
    role === "SUPER_ADMIN"
      ? await prisma.clientEngagement.findMany({
          where: { status: "active" },
          orderBy: { createdAt: "desc" },
          include: { clientOrg: true },
        })
      : await prisma.clientEngagement.findMany({
          where: { consultantUserId, status: "active" },
          orderBy: { createdAt: "desc" },
          include: { clientOrg: true },
        });

  // Batched (was 2 queries per engagement → 2 total): fetch every client's
  // assessments once, pick the latest per org in JS, then one grouped count for
  // open gaps across those latest assessments.
  const orgIds = engagements.map((e) => e.clientOrgId);
  const assessments = await prisma.assessment.findMany({
    where: { orgId: { in: orgIds } },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      orgId: true,
      readinessScore: true,
      blockedCount: true,
      createdAt: true,
    },
  });
  const latestByOrg = new Map<string, (typeof assessments)[number]>();
  for (const a of assessments) {
    if (!latestByOrg.has(a.orgId)) latestByOrg.set(a.orgId, a); // desc → first = latest
  }
  const latestIds = [...latestByOrg.values()].map((a) => a.id);
  const gapGroups = latestIds.length
    ? await prisma.assessmentItem.groupBy({
        by: ["assessmentId"],
        where: {
          assessmentId: { in: latestIds },
          applicable: true,
          status: { in: ["not_implemented", "partial"] },
        },
        _count: true,
      })
    : [];
  const gapsById = new Map(gapGroups.map((g) => [g.assessmentId, g._count]));

  return engagements.map((e) => {
    const latest = latestByOrg.get(e.clientOrgId) ?? null;
    return {
      engagementId: e.id,
      clientOrgId: e.clientOrgId,
      clientName: e.clientOrg.name,
      status: e.status,
      readiness: latest?.readinessScore ?? null,
      openGaps: latest ? (gapsById.get(latest.id) ?? 0) : 0,
      lastAssessed: latest ? latest.createdAt.toISOString().slice(0, 10) : null,
      latestAssessmentId: latest?.id ?? null,
    };
  });
}

/** A consultant's client capacity: active engagements vs their cap. */
export async function getConsultantCapacity(consultantUserId: string) {
  const [activeClients, user] = await Promise.all([
    prisma.clientEngagement.count({
      where: { consultantUserId, status: "active" },
    }),
    prisma.user.findUnique({
      where: { id: consultantUserId },
      select: { consultantMaxClients: true },
    }),
  ]);
  return { activeClients, maxClients: user?.consultantMaxClients ?? null };
}

/** Resolve the consultant + assert engagement access to a client org. */
export async function requireClientAccess(clientOrgId: string) {
  const user = await requireConsultant();
  const ids =
    user.role === "SUPER_ADMIN"
      ? [clientOrgId]
      : (
          await prisma.clientEngagement.findMany({
            where: { consultantUserId: user.id, status: "active" },
            select: { clientOrgId: true },
          })
        ).map((e) => e.clientOrgId);
  if (!canAccessClient(user.role, ids, clientOrgId)) {
    const locale = await getLocale();
    redirect(`/${locale}/consultant`);
  }
  return user;
}
