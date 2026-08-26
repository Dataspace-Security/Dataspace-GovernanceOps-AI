import { Building2, ShieldAlert, ClipboardCheck, Gauge } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/session";
import { requireGroupScope } from "@/lib/group/scope";
import { getGroupPortfolio } from "@/lib/group/queries";
import { prisma } from "@/lib/prisma";
import { hasRole } from "@/lib/utils";
import { Section, KPICard, Card, StatusChip } from "@/components/ui";
import { FeatureUpsell } from "@/components/FeatureUpsell";
import { GroupOnboard } from "./GroupOnboard";
import { EntityAdminInvite } from "./EntityAdminInvite";

const HUB_TONE = { ok: "ok", attention: "risk", critical: "bad" } as const;
const HUB_LABEL = {
  ok: "On track",
  attention: "Attention",
  critical: "Critical",
} as const;

export const dynamic = "force-dynamic";

export default async function GroupPage() {
  const t = await getTranslations("Nav");
  const user = await requireUser();
  const isAdmin = hasRole(user.role, "ADMIN");
  const scope = await requireGroupScope();

  if (!scope.ok) {
    return (
      <FeatureUpsell
        isAdmin={isAdmin}
        title={t("group")}
        description="Oversee many franchise sub-tenant organisations — each an independent Data Fiduciary — from one read-only group cockpit, metered by your plan."
        upgradeTo="enterprise"
      />
    );
  }

  const portfolio = await getGroupPortfolio(scope.userId);

  // Which managed franchises already have a login, and that admin's email (for
  // password re-issue) — first ADMIN per org.
  const adminUsers = await prisma.user.findMany({
    where: { orgId: { in: scope.managedOrgIds }, role: "ADMIN" },
    select: { orgId: true, email: true },
    orderBy: { createdAt: "asc" },
  });
  const adminByOrg = new Map<string, string>();
  for (const u of adminUsers) {
    if (u.orgId && !adminByOrg.has(u.orgId)) adminByOrg.set(u.orgId, u.email);
  }

  return (
    <Section>
      {/* Header — title + entity-capacity meter + add-entity action */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-3xl font-extrabold tracking-tight">
            <Building2 className="text-primary h-7 w-7" aria-hidden="true" />
            Group oversight
          </h1>
          <p className="text-muted-foreground mt-2 max-w-2xl">
            Read-only posture across your franchise sub-tenants. Each franchise
            is its own Data Fiduciary; you see their trust and readiness, not
            their data.
          </p>
        </div>
        <GroupOnboard cap={scope.cap} current={scope.managedOrgIds.length} />
      </div>

      {/* Group stat band */}
      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <KPICard
          label="Entities"
          value={`${scope.managedOrgIds.length} / ${scope.cap}`}
          icon={<Building2 className="h-5 w-5" />}
          variant="primary"
        />
        <KPICard
          label="Entities at risk"
          value={portfolio.summary.clientsAtRisk}
          icon={<ShieldAlert className="h-5 w-5" />}
          variant={portfolio.summary.clientsAtRisk > 0 ? "warning" : "success"}
        />
        <KPICard
          label="Items needing attention"
          value={portfolio.summary.totalAttention}
          icon={<ClipboardCheck className="h-5 w-5" />}
          variant={portfolio.summary.totalAttention > 0 ? "warning" : "default"}
        />
        <KPICard
          label="Avg Trust Score"
          value={portfolio.summary.avgTrustScore}
          icon={<Gauge className="h-5 w-5" />}
        />
      </div>

      {/* Franchise entity rollup — read-only, attention-first */}
      <Card className="mt-8" padded={false}>
        <div className="border-border border-b px-5 py-3 text-sm font-semibold">
          Franchise entities ({portfolio.rows.length})
        </div>
        {portfolio.rows.length === 0 ? (
          <p className="text-muted-foreground px-5 py-10 text-center text-sm">
            No franchise entities yet. Use{" "}
            <span className="text-foreground font-medium">
              Add franchise entity
            </span>{" "}
            above to provision your first sub-tenant.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-muted-foreground border-border border-b text-left text-xs tracking-wide uppercase">
                  <th className="px-5 py-2 font-semibold">Franchise</th>
                  <th className="px-5 py-2 font-semibold">Status</th>
                  <th className="px-5 py-2 font-semibold">Attention</th>
                  <th className="px-5 py-2 font-semibold">DPR overdue</th>
                  <th className="px-5 py-2 font-semibold">Breaches overdue</th>
                  <th className="px-5 py-2 font-semibold">Trust</th>
                  <th className="px-5 py-2 font-semibold">Access</th>
                </tr>
              </thead>
              <tbody className="divide-border divide-y">
                {portfolio.rows.map((r) => (
                  <tr key={r.clientOrgId} className="hover:bg-surface-muted">
                    <td className="px-5 py-3 font-medium">{r.clientName}</td>
                    <td className="px-5 py-3">
                      <StatusChip tone={HUB_TONE[r.state]}>
                        {HUB_LABEL[r.state]}
                      </StatusChip>
                    </td>
                    <td className="px-5 py-3 tabular-nums">
                      {r.attentionCount || "—"}
                    </td>
                    <td className="px-5 py-3 tabular-nums">
                      {r.dprOverdue || "—"}
                    </td>
                    <td className="px-5 py-3 tabular-nums">
                      {r.incidentsOverdue || "—"}
                    </td>
                    <td className="px-5 py-3 font-semibold tabular-nums">
                      {r.trustScore}
                    </td>
                    <td className="px-5 py-3">
                      <EntityAdminInvite
                        orgId={r.clientOrgId}
                        orgName={r.clientName}
                        hasAdmin={adminByOrg.has(r.clientOrgId)}
                        adminEmail={adminByOrg.get(r.clientOrgId) ?? null}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </Section>
  );
}
