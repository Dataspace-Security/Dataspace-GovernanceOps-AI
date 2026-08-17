import { getLocale, getTranslations } from "next-intl/server";
import { FileText } from "lucide-react";
import { requireUser } from "@/lib/session";
import { hasPlanFeature, upgradePlanFor } from "@/lib/billing";
import { Section, PageHeader } from "@/components/ui";
import { FeatureUpsell } from "@/components/FeatureUpsell";
import { getPrivacyNoticeSummary } from "@/lib/governance/privacy-notice-queries";
import { NoticeConsole } from "./NoticeConsole";

export const dynamic = "force-dynamic";

/**
 * Itemised §5 privacy notice (NOT). Per-language editor for the three §5 items,
 * publish/version control, and a stable public share link. Drives the mandatory
 * "notice" row on the /governance banner.
 */
export default async function NoticePage() {
  const user = await requireUser();
  const entitled = user.orgId
    ? await hasPlanFeature(user.orgId, "governance")
    : false;

  if (!entitled || !user.orgId) {
    const t = await getTranslations();
    return (
      <FeatureUpsell
        title={t("Nav.notice")}
        description={t("Stubs.governance")}
        upgradeTo={upgradePlanFor("governance")}
      />
    );
  }

  const [summary, locale] = await Promise.all([
    getPrivacyNoticeSummary(user.orgId),
    getLocale(),
  ]);

  return (
    <Section>
      <PageHeader
        eyebrow="DPDP §5"
        icon={<FileText className="h-3.5 w-3.5" />}
        title="Privacy notice"
        subtitle="Publish the itemised notice every data principal must receive — the personal data and purposes, how to exercise rights and withdraw consent, and how to complain to the Board — in English and any Eighth-Schedule language."
      />
      <NoticeConsole summary={summary} locale={locale} />
    </Section>
  );
}
