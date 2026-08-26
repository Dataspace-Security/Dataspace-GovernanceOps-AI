import { requireUser } from "@/lib/session";
import { hasPlanFeature, upgradePlanFor } from "@/lib/billing";
import { getRegionHeat } from "@/lib/store/queries";
import { Section, Card, PageHeader } from "@/components/ui";
import { FeatureUpsell } from "@/components/FeatureUpsell";
import { MapPin } from "lucide-react";

export const dynamic = "force-dynamic";

const tile = (v: number | null) =>
  v == null
    ? "bg-surface-muted text-muted-foreground"
    : v >= 80
      ? "bg-success/12 text-success"
      : v >= 50
        ? "bg-warning/12 text-warning"
        : "bg-danger/12 text-danger";

export default async function RegionsPage() {
  const user = await requireUser();
  const entitled = user.orgId
    ? await hasPlanFeature(user.orgId, "governance")
    : false;

  if (!entitled || !user.orgId) {
    return (
      <FeatureUpsell
        isAdmin={user.role === "ADMIN" || user.role === "SUPER_ADMIN"}
        title="Region Compliance Heat Map"
        description="See DPDP posture across your retail estate by region — franchise trust, store coverage and open data-principal requests at a glance."
        upgradeTo={upgradePlanFor("governance")}
      />
    );
  }

  const regions = await getRegionHeat(user.orgId);

  return (
    <Section>
      <PageHeader
        eyebrow="Regional"
        icon={<MapPin className="h-3.5 w-3.5" />}
        title="Region compliance"
        subtitle="DPDP posture across your retail estate by region. Heat reflects the average Franchise Trust Score for the region."
      />

      {regions.length === 0 ? (
        <Card className="mt-8 text-center">
          <p className="text-muted-foreground text-sm">
            No regions mapped yet. Import stores/franchises with a region to
            populate the heat map.
          </p>
        </Card>
      ) : (
        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {regions.map((r) => (
            <Card key={r.region} className="overflow-hidden p-0">
              <div
                className={`flex items-baseline justify-between p-4 ${tile(r.avgTrust)}`}
              >
                <span className="text-lg font-bold">{r.region}</span>
                <span className="text-3xl font-extrabold tabular-nums">
                  {r.avgTrust == null ? "—" : `${r.avgTrust}%`}
                </span>
              </div>
              <div className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 px-4 py-3 text-xs">
                <span>{r.stores} stores</span>
                <span>{r.franchises} franchises</span>
                <span
                  className={r.openDsrs > 0 ? "text-danger font-semibold" : ""}
                >
                  {r.openDsrs} open DSR{r.openDsrs === 1 ? "" : "s"}
                </span>
              </div>
            </Card>
          ))}
        </div>
      )}
    </Section>
  );
}
