import { requireUser } from "@/lib/session";
import { hasPlanFeature, upgradePlanFor } from "@/lib/billing";
import {
  getPersonnel,
  getCurrentTraining,
  getPersonnelStats,
} from "@/lib/governance/personnel-queries";
import { Section, PageHeader } from "@/components/ui";
import { FeatureUpsell } from "@/components/FeatureUpsell";
import { Users } from "lucide-react";
import { PersonnelConsole } from "./PersonnelConsole";

export const dynamic = "force-dynamic";

export default async function PersonnelPage() {
  const user = await requireUser();
  const entitled = user.orgId
    ? await hasPlanFeature(user.orgId, "governance")
    : false;

  if (!entitled || !user.orgId) {
    return (
      <FeatureUpsell
        isAdmin={user.role === "ADMIN" || user.role === "SUPER_ADMIN"}
        title="Personnel"
        description="Who can access personal data, plus privacy-training acknowledgement and clean offboarding — the DPDP §8(5) accountability story."
        upgradeTo={upgradePlanFor("governance")}
      />
    );
  }

  const [people, training, stats] = await Promise.all([
    getPersonnel(user.orgId),
    getCurrentTraining(user.orgId),
    getPersonnelStats(user.orgId),
  ]);

  return (
    <Section>
      <PageHeader
        eyebrow="People"
        icon={<Users className="h-3.5 w-3.5" />}
        title="Personnel"
        subtitle="Access to personal data, privacy-training acknowledgement, and clean offboarding — the accountability backbone for DPDP §8(5)."
      />
      <PersonnelConsole people={people} training={training} stats={stats} />
    </Section>
  );
}
