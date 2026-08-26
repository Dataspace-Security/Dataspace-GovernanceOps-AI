import { getTranslations } from "next-intl/server";
import { Webhook } from "lucide-react";
import { requireUser } from "@/lib/session";
import { hasPlanFeature, upgradePlanFor } from "@/lib/billing";
import { Section, PageHeader } from "@/components/ui";
import { FeatureUpsell } from "@/components/FeatureUpsell";
import { getConsentManagerSummary } from "@/lib/governance/consent-manager-queries";
import { ConsentManagerConsole } from "./ConsentManagerConsole";

export const dynamic = "force-dynamic";

/**
 * Consent Manager integration (DPDP §6). Connect a registered Consent Manager,
 * store the shared HMAC secret (encrypted), expose the signed inbound webhook,
 * and log received consent events. Withdrawals land in the consent ledger.
 */
export default async function ConsentManagerPage() {
  const user = await requireUser();
  const entitled = user.orgId
    ? await hasPlanFeature(user.orgId, "governance")
    : false;

  if (!entitled || !user.orgId) {
    const t = await getTranslations();
    return (
      <FeatureUpsell
        isAdmin={user.role === "ADMIN" || user.role === "SUPER_ADMIN"}
        title={t("Nav.consentManager")}
        description={t("Stubs.governance")}
        upgradeTo={upgradePlanFor("governance")}
      />
    );
  }

  const summary = await getConsentManagerSummary(user.orgId);

  return (
    <Section>
      <PageHeader
        eyebrow="DPDP §6"
        icon={<Webhook className="h-3.5 w-3.5" />}
        title="Consent Manager"
        subtitle="Connect a registered Consent Manager so data principals can grant, manage and withdraw consent through a single platform. Inbound events are authenticated by an HMAC signature; verified withdrawals are recorded in your consent ledger."
      />
      <ConsentManagerConsole summary={summary} />
    </Section>
  );
}
