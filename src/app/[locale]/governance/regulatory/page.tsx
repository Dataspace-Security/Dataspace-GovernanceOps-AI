import { requireUser } from "@/lib/session";
import { hasPlanFeature, upgradePlanFor } from "@/lib/billing";
import { getRegWatchForOrg } from "@/lib/compliance/regwatch";
import { Badge, Button, Card, Section, PageHeader } from "@/components/ui";
import { FeatureUpsell } from "@/components/FeatureUpsell";
import { AlertTriangle, ArrowRight, Radio } from "lucide-react";
import { RegWatchFeed } from "./RegWatchFeed";

export const dynamic = "force-dynamic";

export default async function RegulatoryWatchPage() {
  const user = await requireUser();
  const entitled = user.orgId
    ? await hasPlanFeature(user.orgId, "monitoring")
    : false;

  if (!entitled || !user.orgId) {
    return (
      <FeatureUpsell
        isAdmin={user.role === "ADMIN" || user.role === "SUPER_ADMIN"}
        title="Regulatory Watch"
        description="A live feed of DPDP, RBI, SEBI, CERT-In and ISO updates — automatically mapped to the controls they impact, so you know exactly what to re-assess when the rules change."
        upgradeTo={upgradePlanFor("monitoring")}
      />
    );
  }

  const { impact, updates, hidden, latestAssessmentId } =
    await getRegWatchForOrg(user.orgId);
  const needsReassess = impact.newSinceLastAssessment > 0;

  return (
    <Section>
      <PageHeader
        eyebrow="Regulatory watch"
        icon={<Radio className="h-3.5 w-3.5" />}
        title="Regulatory Watch"
        subtitle="Regulator updates mapped to the controls they impact across your in-scope frameworks."
      />

      {/* Impact banner */}
      <Card
        className={
          needsReassess ? "border-warning/40 bg-warning/5 mt-6" : "mt-6"
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle
              className={
                needsReassess
                  ? "text-warning mt-0.5 h-6 w-6"
                  : "text-muted-foreground mt-0.5 h-6 w-6"
              }
            />
            <div>
              <p className="text-lg font-bold">
                {impact.impactedControlCount} of your controls impacted
              </p>
              <p className="text-muted-foreground text-sm">
                {impact.relevantUpdates} updates across your frameworks
                {needsReassess
                  ? ` · ${impact.newSinceLastAssessment} published since your last assessment`
                  : " · nothing new since your last assessment"}
                .
              </p>
              {Object.keys(impact.byFramework).length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {Object.entries(impact.byFramework).map(([k, n]) => (
                    <Badge key={k} variant="neutral">
                      {k}: {n}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          </div>
          {needsReassess && (
            <Button href="/compliance/new">
              Re-assess <ArrowRight className="h-4 w-4" />
            </Button>
          )}
        </div>
      </Card>

      {/* Feed (client — acknowledge / snooze / dismiss) */}
      <RegWatchFeed initialUpdates={updates} initialHidden={hidden} />

      {latestAssessmentId && (
        <p className="text-muted-foreground mt-6 text-xs">
          Highlighted controls are in your current assessment scope.
          Re-assessing refreshes your readiness against the latest rules.
        </p>
      )}
    </Section>
  );
}
