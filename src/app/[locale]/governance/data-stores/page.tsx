import { requireUser } from "@/lib/session";
import { hasPlanFeature, upgradePlanFor } from "@/lib/billing";
import { getDataStores } from "@/lib/governance/data-store-queries";
import { Section, PageHeader } from "@/components/ui";
import { FeatureUpsell } from "@/components/FeatureUpsell";
import { DataStorePanel } from "./DataStorePanel";
import { Database } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function DataStoresPage() {
  const user = await requireUser();
  const entitled = user.orgId
    ? await hasPlanFeature(user.orgId, "governance")
    : false;

  if (!entitled || !user.orgId) {
    return (
      <FeatureUpsell
        isAdmin={user.role === "ADMIN" || user.role === "SUPER_ADMIN"}
        title="Data Stores"
        description="A register of every system that holds personal data — classified, risk-scored, cross-border aware, and linked to your RoPA. The DPDP §8 data-inventory backbone."
        upgradeTo={upgradePlanFor("governance")}
      />
    );
  }

  const stores = await getDataStores(user.orgId);

  return (
    <Section>
      <PageHeader
        eyebrow="Data inventory"
        icon={<Database className="h-3.5 w-3.5" />}
        title="Data Stores"
        subtitle="Where personal data lives — type, region (cross-border §16), encryption, retention (§8(7)) and risk. The data-inventory backbone for DPDP."
      />
      <DataStorePanel stores={stores} />
    </Section>
  );
}
