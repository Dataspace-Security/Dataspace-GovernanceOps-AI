import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { hasPlanFeature, upgradePlanFor } from "@/lib/billing";
import { getConsentOverview, getConsentSources } from "@/lib/consent/queries";
import { Section, PageHeader } from "@/components/ui";
import { FeatureUpsell } from "@/components/FeatureUpsell";
import { BadgeCheck } from "lucide-react";
import { ConsentConsole } from "./ConsentConsole";
import { ConsentSources } from "./ConsentSources";

export const dynamic = "force-dynamic";

export default async function ConsentPage() {
  const user = await requireUser();
  const entitled = user.orgId
    ? await hasPlanFeature(user.orgId, "governance")
    : false;

  if (!entitled || !user.orgId) {
    return (
      <FeatureUpsell
        isAdmin={user.role === "ADMIN" || user.role === "SUPER_ADMIN"}
        title="Consent Management"
        description="Define your consent purposes, collect and withdraw consent from data principals, and keep an auditable consent ledger under the DPDP Act."
        upgradeTo={upgradePlanFor("governance")}
      />
    );
  }

  const [overview, share, sources] = await Promise.all([
    getConsentOverview(user.orgId),
    prisma.consentShare.findUnique({ where: { orgId: user.orgId } }),
    getConsentSources(user.orgId),
  ]);
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  return (
    <Section>
      <PageHeader
        eyebrow="Consent management"
        icon={<BadgeCheck className="h-3.5 w-3.5" />}
        title="Consent Management"
        subtitle="Define consent purposes, share a public consent page, and keep an auditable grant/withdrawal ledger."
      />
      <ConsentSources rows={sources} />
      <ConsentConsole
        overview={overview}
        share={{
          token: share?.token ?? null,
          enabled: share?.enabled ?? false,
        }}
        baseUrl={baseUrl}
      />
    </Section>
  );
}
