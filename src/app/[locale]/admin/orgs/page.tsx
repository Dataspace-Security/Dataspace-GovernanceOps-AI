import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { Building2 } from "lucide-react";
import { getCurrentUser, roleRank } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { grantsPaidPlan } from "@/lib/billing-status";
import { PageHeader } from "@/components/ui";
import { CreateOrg } from "./CreateOrg";
import {
  OrgPlanTable,
  type OrgRow,
  type PlanOption,
  type HistoryEntry,
} from "./OrgPlanTable";

export const dynamic = "force-dynamic";

export default async function AdminOrgsPage() {
  const user = await getCurrentUser();
  if (!user || roleRank[user.role] < roleRank["ADMIN"]) {
    redirect(`/${await getLocale()}/login`);
  }
  if (user.role !== "SUPER_ADMIN") {
    redirect(`/${await getLocale()}/admin`);
  }

  const [orgs, plans, auditRows] = await Promise.all([
    prisma.organization.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        _count: { select: { users: true } },
        subscription: { include: { plan: { select: { name: true } } } },
      },
    }),
    prisma.plan.findMany({ orderBy: { priceMonthly: "asc" } }),
    prisma.auditLog.findMany({
      where: { action: "admin.org.plan.set" },
      orderBy: { createdAt: "desc" },
      take: 500,
      include: { actor: { select: { email: true, name: true } } },
    }),
  ]);

  // Group plan-change history per org (target = orgId), newest first.
  const historyByOrg: Record<string, HistoryEntry[]> = {};
  for (const a of auditRows) {
    if (!a.target) continue;
    const meta = (a.meta ?? {}) as Record<string, unknown>;
    (historyByOrg[a.target] ??= []).push({
      at: a.createdAt.toISOString(),
      planKey: typeof meta.planKey === "string" ? meta.planKey : "—",
      billingCycle:
        typeof meta.billingCycle === "string" ? meta.billingCycle : null,
      expiresAt: typeof meta.expiresAt === "string" ? meta.expiresAt : null,
      actor: a.actor?.email ?? a.actor?.name ?? "system",
    });
  }

  const nowMs = new Date().getTime();
  const rows: OrgRow[] = orgs.map((o) => {
    const sub = o.subscription;
    const paid = !!sub && grantsPaidPlan(sub.status);
    return {
      id: o.id,
      name: o.name,
      billingEmail: o.billingEmail,
      users: o._count.users,
      planKey: sub?.planKey ?? "free",
      planName: sub?.plan.name ?? "Free",
      paid,
      status: sub?.status ?? "free",
      billingCycle: sub?.billingCycle ?? null,
      compExpiresAt: sub?.compExpiresAt
        ? sub.compExpiresAt.toISOString()
        : null,
      expired:
        paid && !!sub?.compExpiresAt && sub.compExpiresAt.getTime() <= nowMs,
    };
  });

  const planOptions: PlanOption[] = plans.map((p) => ({
    key: p.key,
    name: p.name,
  }));

  return (
    <div>
      <PageHeader
        eyebrow="Tenants"
        icon={<Building2 className="h-3.5 w-3.5" />}
        title="Organisations"
        subtitle="Manage company accounts and their subscription plans."
      />

      <div className="mt-6">
        <CreateOrg />
      </div>

      <OrgPlanTable
        orgs={rows}
        plans={planOptions}
        historyByOrg={historyByOrg}
      />
    </div>
  );
}
