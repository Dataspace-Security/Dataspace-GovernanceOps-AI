import { getTranslations } from "next-intl/server";
import { Contact } from "lucide-react";
import { requireUser } from "@/lib/session";
import { hasPlanFeature, upgradePlanFor } from "@/lib/billing";
import { Section, PageHeader } from "@/components/ui";
import { FeatureUpsell } from "@/components/FeatureUpsell";
import {
  getGovernanceContacts,
  getNominees,
} from "@/lib/governance/contacts-queries";
import { ContactsConsole } from "./ContactsConsole";

export const dynamic = "force-dynamic";

/**
 * Governance contacts (DPDP §8 DPO/contact, §13 grievance officer) + the §14
 * nominee register. Lives under the Records hub. The mandatory-duties banner on
 * /governance reflects whether the DPO is published and the grievance officer
 * is set.
 */
export default async function ContactsPage() {
  const user = await requireUser();
  const entitled = user.orgId
    ? await hasPlanFeature(user.orgId, "governance")
    : false;

  if (!entitled || !user.orgId) {
    const t = await getTranslations();
    return (
      <FeatureUpsell
        isAdmin={user.role === "ADMIN" || user.role === "SUPER_ADMIN"}
        title={t("Nav.contacts")}
        description={t("Stubs.governance")}
        upgradeTo={upgradePlanFor("governance")}
      />
    );
  }

  const [contacts, nominees] = await Promise.all([
    getGovernanceContacts(user.orgId),
    getNominees(user.orgId),
  ]);

  return (
    <Section>
      <PageHeader
        eyebrow="DPDP contacts"
        icon={<Contact className="h-3.5 w-3.5" />}
        title="Contacts & nominees"
        subtitle="Publish your DPO / contact (§8) and grievance officer (§13), and keep the §14 nominee register."
      />
      <ContactsConsole contacts={contacts} nominees={nominees} />
    </Section>
  );
}
