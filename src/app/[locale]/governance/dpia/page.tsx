import { requireUser } from "@/lib/session";
import { hasPlanFeature, upgradePlanFor } from "@/lib/billing";
import { getDpias } from "@/lib/dpia/queries";
import { Section, PageHeader } from "@/components/ui";
import { FeatureUpsell } from "@/components/FeatureUpsell";
import { DpiaConsole } from "./DpiaConsole";
import { ShieldAlert } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function DpiaPage() {
  const user = await requireUser();
  const entitled = user.orgId
    ? await hasPlanFeature(user.orgId, "governance")
    : false;

  if (!entitled || !user.orgId) {
    return (
      <FeatureUpsell
        isAdmin={user.role === "ADMIN" || user.role === "SUPER_ADMIN"}
        title="Data Protection Impact Assessments"
        description="Run DPDP-aligned DPIAs for high-risk processing: a templated questionnaire, an auto-computed risk rating, mitigation actions and a sign-off trail."
        upgradeTo={upgradePlanFor("governance")}
      />
    );
  }

  const dpias = await getDpias(user.orgId);

  return (
    <Section>
      <PageHeader
        eyebrow="Risk assessment"
        icon={<ShieldAlert className="h-3.5 w-3.5" />}
        title="Impact Assessments"
        subtitle="Data Protection Impact Assessments for high-risk processing — risk rating, mitigations and sign-off."
      />
      <DpiaConsole dpias={dpias} />
    </Section>
  );
}
