import { getTranslations } from "next-intl/server";
import { Globe } from "lucide-react";
import { requireUser } from "@/lib/session";
import { hasPlanFeature, upgradePlanFor } from "@/lib/billing";
import { Section, PageHeader } from "@/components/ui";
import { FeatureUpsell } from "@/components/FeatureUpsell";
import { getCrossBorderSummary } from "@/lib/governance/cross-border-queries";
import { TransfersConsole } from "./TransfersConsole";

export const dynamic = "force-dynamic";

/**
 * Cross-border transfers (DPDP §16). The transfer register, the org's
 * notified-restricted country list, and restricted-destination flagging.
 * Drives the conditional "crossborder" row on the /governance banner.
 */
export default async function TransfersPage() {
  const user = await requireUser();
  const entitled = user.orgId
    ? await hasPlanFeature(user.orgId, "governance")
    : false;

  if (!entitled || !user.orgId) {
    const t = await getTranslations();
    return (
      <FeatureUpsell
        isAdmin={user.role === "ADMIN" || user.role === "SUPER_ADMIN"}
        title={t("Nav.transfers")}
        description={t("Stubs.governance")}
        upgradeTo={upgradePlanFor("governance")}
      />
    );
  }

  const summary = await getCrossBorderSummary(user.orgId);

  return (
    <Section>
      <PageHeader
        eyebrow="DPDP §16"
        icon={<Globe className="h-3.5 w-3.5" />}
        title="Cross-border transfers"
        subtitle="Record transfers outside India with their legal basis, and flag any destination the government has notified as restricted (§16(1))."
      />
      <TransfersConsole summary={summary} />
    </Section>
  );
}
