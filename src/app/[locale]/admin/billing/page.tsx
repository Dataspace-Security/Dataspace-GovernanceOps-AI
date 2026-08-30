import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { hasRole } from "@/lib/utils";
import { formatPrice } from "@/lib/utils";
import { SubscriptionsByPlanChart } from "./SubscriptionsByPlanChart";
import { RevenueChart } from "./RevenueChart";
import {
  OrgBillingTable,
  type OrgBillingRow,
  type BillingSummary,
} from "./OrgBillingTable";

export const dynamic = "force-dynamic";

export default async function AdminBillingPage() {
  const admin = await requireRole("ADMIN");
  const isSuperAdmin = hasRole(admin.role, "SUPER_ADMIN");
  if (!isSuperAdmin) {
    return (
      <p className="text-muted-foreground">Access restricted to Super Admin.</p>
    );
  }

  // ── Platform summary ─────────────────────────────────────────────────────
  const [
    orgCount,
    totalSubs,
    activeSubs,
    trialSubs,
    freeSubs,
    totalRevenuePaise,
    recentEvents,
    allSubs,
  ] = await Promise.all([
    prisma.organization.count(),
    prisma.subscription.count(),
    prisma.subscription.count({
      where: { status: "active", planKey: { not: "free" } },
    }),
    prisma.subscription.count({ where: { status: "trialing" } }),
    prisma.subscription.count({ where: { planKey: "free" } }),
    prisma.invoice.aggregate({
      where: { status: "paid" },
      _sum: { amountPaise: true },
    }),
    prisma.paymentEvent.findMany({
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    prisma.subscription.findMany({
      where: { planKey: { not: "free" } },
      include: {
        plan: { select: { name: true, seatLimit: true } },
        org: { select: { name: true, billingEmail: true } },
        invoices: {
          where: { status: "paid" },
          select: { amountPaise: true, paidAt: true },
          orderBy: { paidAt: "desc" },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const summary: BillingSummary = {
    orgCount,
    totalSubs,
    activeSubs,
    trialSubs,
    freeSubs,
    totalRevenuePaise: totalRevenuePaise._sum.amountPaise ?? 0,
  };

  // Build org rows for the table
  const now = new Date();
  const orgRows: OrgBillingRow[] = allSubs.map((s) => ({
    orgId: s.orgId,
    orgName: s.org.name,
    planKey: s.planKey,
    planName: s.plan?.name ?? "Free",
    status: s.status,
    billingCycle: s.billingCycle,
    currentPeriodEnd: s.currentPeriodEnd?.toISOString() ?? null,
    trialEndsAt: s.trialEndsAt?.toISOString() ?? null,
    compExpiresAt: s.compExpiresAt?.toISOString() ?? null,
    seatLimit: s.plan?.seatLimit ?? 1,
    seatsUsed: s.seatsUsed,
    totalPaidPaise: s.invoices.reduce((sum, inv) => sum + inv.amountPaise, 0),
    lastPaymentAt: s.invoices[0]?.paidAt?.toISOString() ?? null,
    createdAt: s.createdAt.toISOString(),
    expired:
      s.status === "active" &&
      !!s.compExpiresAt &&
      s.compExpiresAt.getTime() <= now.getTime(),
  }));

  // Plan distribution for chart
  const planDistribution = allSubs.reduce<Record<string, number>>((acc, s) => {
    acc[s.planKey] = (acc[s.planKey] || 0) + 1;
    return acc;
  }, {});

  const revenueEvents = recentEvents.map((e) => ({
    date: e.createdAt.toISOString().slice(0, 10),
    amount: e.amount,
  }));

  return (
    <div>
      <h1 className="text-3xl font-extrabold tracking-tight">
        Billing Overview
      </h1>
      <p className="text-muted-foreground mt-2">
        Platform-wide subscription health, revenue, and organisation billing.
      </p>

      {/* Summary cards */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <SummaryCard label="Organisations" value={String(orgCount)} />
        <SummaryCard label="Active paid" value={String(activeSubs)} accent />
        <SummaryCard
          label="Trials"
          value={String(trialSubs)}
          warn={trialSubs > 0}
        />
        <SummaryCard label="Free" value={String(freeSubs)} />
        <SummaryCard
          label="Revenue"
          value={formatPrice(summary.totalRevenuePaise)}
          accent
        />
      </div>

      {/* Charts */}
      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <div className="rounded-btn border-border border p-4">
          <h2 className="text-text-tertiary text-sm font-bold tracking-wide uppercase">
            Subscriptions by plan
          </h2>
          <SubscriptionsByPlanChart data={planDistribution} />
        </div>
        <div className="rounded-btn border-border border p-4">
          <h2 className="text-text-tertiary text-sm font-bold tracking-wide uppercase">
            Recent payments
          </h2>
          <RevenueChart events={revenueEvents} />
        </div>
      </div>

      {/* Org table */}
      <div className="mt-8">
        <h2 className="text-lg font-bold">Organisation billing</h2>
        <OrgBillingTable orgs={orgRows} />
      </div>
    </div>
  );
}

function SummaryCard({
  label,
  value,
  accent,
  warn,
}: {
  label: string;
  value: string;
  accent?: boolean;
  warn?: boolean;
}) {
  return (
    <div className="rounded-btn border-border border p-4">
      <p className="text-text-tertiary text-xs font-semibold tracking-wide uppercase">
        {label}
      </p>
      <p
        className={`mt-2 text-2xl font-extrabold ${
          warn ? "text-warning" : accent ? "text-primary" : ""
        }`}
      >
        {value}
      </p>
    </div>
  );
}
