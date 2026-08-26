import { requireUser } from "@/lib/session";
import { hasPlanFeature, upgradePlanFor } from "@/lib/billing";
import { getControlHealth } from "@/lib/program/queries";
import { Section, Card, StatusChip, PageHeader } from "@/components/ui";
import { FeatureUpsell } from "@/components/FeatureUpsell";
import { Link } from "@/i18n/navigation";
import { Activity, ArrowLeft } from "lucide-react";

export const dynamic = "force-dynamic";

/**
 * Continuous Monitoring — Control Health board (its own page so the governance
 * hub card opens into a focused view, not an in-page anchor). Lists every
 * applicable control grouped by health: critical → warning → healthy.
 */
export default async function MonitoringPage() {
  const user = await requireUser();
  const entitled = user.orgId
    ? await hasPlanFeature(user.orgId, "governance")
    : false;

  if (!entitled || !user.orgId) {
    return (
      <FeatureUpsell
        isAdmin={user.role === "ADMIN" || user.role === "SUPER_ADMIN"}
        title="Continuous Monitoring"
        description="A live control-health board — every control graded critical, warning or healthy from your latest assessment and evidence."
        upgradeTo={upgradePlanFor("governance")}
      />
    );
  }

  const health = await getControlHealth(user.orgId);
  const groups = {
    critical: health.filter((c) => c.status === "critical"),
    warning: health.filter((c) => c.status === "warning"),
    healthy: health.filter((c) => c.status === "healthy"),
  };

  return (
    <Section>
      <Link
        href="/governance"
        className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-sm font-medium"
      >
        <ArrowLeft className="h-4 w-4" /> Governance
      </Link>
      <PageHeader
        eyebrow="Continuous monitoring"
        icon={<Activity className="h-3.5 w-3.5" />}
        title="Continuous Monitoring"
        subtitle={
          <>
            Live control health from your latest assessment and evidence —{" "}
            {groups.critical.length} critical · {groups.warning.length} warning
            · {groups.healthy.length} healthy.
          </>
        }
        className="mt-2"
      />

      {health.length === 0 ? (
        <Card className="mt-8 text-center">
          <p className="text-muted-foreground text-sm">
            No control health yet. Run a DPDP assessment to populate the
            monitoring board.
          </p>
        </Card>
      ) : (
        <div className="mt-6 grid gap-4 lg:grid-cols-3">
          {(
            [
              ["critical", "🔴 Critical", "bad"],
              ["warning", "🟡 Warning", "risk"],
              ["healthy", "🟢 Healthy", "ok"],
            ] as const
          ).map(([key, label, tone]) => (
            <Card key={key} padded={false} className="flex h-full flex-col">
              <div className="border-border flex items-center justify-between border-b px-4 py-3">
                <span className="text-sm font-semibold">{label}</span>
                <StatusChip tone={tone}>{groups[key].length}</StatusChip>
              </div>
              <ul className="divide-border flex-1 divide-y">
                {groups[key].map((c) => (
                  <li key={c.controlId} className="px-4 py-2.5">
                    <p className="text-[13px] font-medium">
                      <span className="text-text-tertiary mr-1.5 font-mono text-[11px]">
                        {c.code}
                      </span>
                      {c.title}
                    </p>
                    <p className="text-text-tertiary mt-0.5 text-[11px]">
                      {c.reason}
                    </p>
                  </li>
                ))}
                {groups[key].length === 0 && (
                  <li className="text-text-tertiary px-4 py-2.5 text-[13px]">
                    None
                  </li>
                )}
              </ul>
            </Card>
          ))}
        </div>
      )}
    </Section>
  );
}
