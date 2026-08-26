import { requireUser } from "@/lib/session";
import { hasPlanFeature, upgradePlanFor } from "@/lib/billing";
import {
  getRetentionPolicies,
  getRetentionWorklist,
} from "@/lib/governance/retention-queries";
import { Section, PageHeader } from "@/components/ui";
import { FeatureUpsell } from "@/components/FeatureUpsell";
import { RetentionConsole } from "./RetentionConsole";
import { Clock } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function RetentionPage() {
  const user = await requireUser();
  const entitled = user.orgId
    ? await hasPlanFeature(user.orgId, "governance")
    : false;

  if (!entitled || !user.orgId) {
    return (
      <FeatureUpsell
        isAdmin={user.role === "ADMIN" || user.role === "SUPER_ADMIN"}
        title="Retention"
        description="Define how long personal data may be kept and erase it once the purpose is served or consent is withdrawn — the DPDP §8(7) storage-limitation backbone."
        upgradeTo={upgradePlanFor("governance")}
      />
    );
  }

  const [policies, worklist] = await Promise.all([
    getRetentionPolicies(user.orgId),
    getRetentionWorklist(user.orgId, new Date()),
  ]);

  return (
    <Section>
      <PageHeader
        eyebrow="Data lifecycle"
        icon={<Clock className="h-3.5 w-3.5" />}
        title="Retention"
        subtitle="How long each category, data store or consent purpose may be kept — and what triggers erasure. DPDP §8(7) storage limitation."
      />
      <RetentionConsole policies={policies} worklist={worklist} />
    </Section>
  );
}
