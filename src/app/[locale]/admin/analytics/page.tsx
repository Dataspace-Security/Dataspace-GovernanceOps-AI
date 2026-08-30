import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function AdminAnalyticsPage() {
  const admin = await requireRole("ADMIN");

  const [orgCount, userCount, subActive, subTrialing, subFree, frameworkCount] =
    await Promise.all([
      prisma.organization.count(),
      prisma.user.count(),
      prisma.subscription.count({
        where: { status: "active", planKey: { not: "free" } },
      }),
      prisma.subscription.count({ where: { status: "trialing" } }),
      prisma.subscription.count({ where: { planKey: "free" } }),
      prisma.framework.count({ where: { isActive: true } }),
    ]);

  return (
    <div>
      <PageHeader
        eyebrow="Metrics"
        title="Analytics"
        subtitle="Platform-wide usage and subscription health."
      />
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-btn border-border border p-5">
          <p className="text-muted-foreground text-sm">Organisations</p>
          <p className="mt-1 text-3xl font-bold">{orgCount}</p>
        </div>
        <div className="rounded-btn border-border border p-5">
          <p className="text-muted-foreground text-sm">Users</p>
          <p className="mt-1 text-3xl font-bold">{userCount}</p>
        </div>
        <div className="rounded-btn border-border border p-5">
          <p className="text-muted-foreground text-sm">Active subscriptions</p>
          <p className="mt-1 text-3xl font-bold">{subActive}</p>
        </div>
        <div className="rounded-btn border-border border p-5">
          <p className="text-muted-foreground text-sm">Trialing</p>
          <p className="mt-1 text-3xl font-bold">{subTrialing}</p>
        </div>
        <div className="rounded-btn border-border border p-5">
          <p className="text-muted-foreground text-sm">Free plan</p>
          <p className="mt-1 text-3xl font-bold">{subFree}</p>
        </div>
        <div className="rounded-btn border-border border p-5">
          <p className="text-muted-foreground text-sm">Active frameworks</p>
          <p className="mt-1 text-3xl font-bold">{frameworkCount}</p>
        </div>
      </div>
    </div>
  );
}
