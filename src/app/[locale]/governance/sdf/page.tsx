import { getTranslations } from "next-intl/server";
import { Landmark } from "lucide-react";
import { requireUser } from "@/lib/session";
import { hasPlanFeature, upgradePlanFor } from "@/lib/billing";
import { Section, PageHeader } from "@/components/ui";
import { FeatureUpsell } from "@/components/FeatureUpsell";
import {
  getDataAudits,
  getSdfSummary,
  getSdfCadenceStatus,
} from "@/lib/governance/sdf-queries";
import { SdfConsole } from "./SdfConsole";

export const dynamic = "force-dynamic";

/**
 * Significant Data Fiduciary (DPDP §10). Classification, the four §10 duties
 * (DPO, independent auditor, periodic DPIA, periodic audit) and the independent
 * data-audit register. Drives the conditional "sdf" row on the /governance banner.
 */
export default async function SdfPage() {
  const user = await requireUser();
  const entitled = user.orgId
    ? await hasPlanFeature(user.orgId, "governance")
    : false;

  if (!entitled || !user.orgId) {
    const t = await getTranslations();
    return (
      <FeatureUpsell
        isAdmin={user.role === "ADMIN" || user.role === "SUPER_ADMIN"}
        title={t("Nav.sdf")}
        description={t("Stubs.governance")}
        upgradeTo={upgradePlanFor("governance")}
      />
    );
  }

  const [summary, audits, cadence] = await Promise.all([
    getSdfSummary(user.orgId),
    getDataAudits(user.orgId),
    getSdfCadenceStatus(user.orgId),
  ]);

  return (
    <Section>
      <PageHeader
        eyebrow="DPDP §10"
        icon={<Landmark className="h-3.5 w-3.5" />}
        title="Significant Data Fiduciary"
        subtitle="DPO (§10(2)(a)), an independent data auditor (§10(2)(b)), and periodic DPIA & data audits (§10(2)(c))."
      />
      <SdfConsole summary={summary} audits={audits} cadence={cadence} />
    </Section>
  );
}
