import { getTranslations } from "next-intl/server";
import { Baby } from "lucide-react";
import { requireUser } from "@/lib/session";
import { hasPlanFeature, upgradePlanFor } from "@/lib/billing";
import { Section, PageHeader } from "@/components/ui";
import { FeatureUpsell } from "@/components/FeatureUpsell";
import {
  getChildrenConfig,
  getGuardianConsents,
  getChildrenSummary,
} from "@/lib/governance/children-queries";
import { ChildrenConsole } from "./ChildrenConsole";

export const dynamic = "force-dynamic";

/**
 * Children's data (DPDP §9). The §9(2)/(3) attestations + age-verification
 * method, the public age-gate share link, and the verifiable parental-consent
 * register. Drives the conditional "children" row on the /governance banner.
 */
export default async function ChildrenPage() {
  const user = await requireUser();
  const entitled = user.orgId
    ? await hasPlanFeature(user.orgId, "governance")
    : false;

  if (!entitled || !user.orgId) {
    const t = await getTranslations();
    return (
      <FeatureUpsell
        isAdmin={user.role === "ADMIN" || user.role === "SUPER_ADMIN"}
        title={t("Nav.children")}
        description={t("Stubs.governance")}
        upgradeTo={upgradePlanFor("governance")}
      />
    );
  }

  const [config, consents, summary] = await Promise.all([
    getChildrenConfig(user.orgId),
    getGuardianConsents(user.orgId),
    getChildrenSummary(user.orgId),
  ]);

  return (
    <Section>
      <PageHeader
        eyebrow="DPDP §9"
        icon={<Baby className="h-3.5 w-3.5" />}
        title="Children's data"
        subtitle="Verifiable parental consent (§9(1)), no detriment to children (§9(2)), and no tracking or targeted ads (§9(3))."
      />
      <ChildrenConsole
        config={config}
        consents={consents}
        readiness={summary.readiness}
        tally={summary.tally}
      />
    </Section>
  );
}
