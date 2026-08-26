import { requireUser } from "@/lib/session";
import { hasPlanFeature, upgradePlanFor } from "@/lib/billing";
import { hasRole } from "@/lib/utils";
import { prisma } from "@/lib/prisma";
import { getProcessorsBoard } from "@/lib/processor/queries";
import { getCampaignsBoard, getRenewals } from "@/lib/campaign/queries";
import { Section, Button, PageHeader } from "@/components/ui";
import { FeatureUpsell } from "@/components/FeatureUpsell";
import { Users } from "lucide-react";
import { ProcessorConsole } from "./ProcessorConsole";
import { CampaignManager } from "./CampaignManager";
import { RenewalCalendar } from "./RenewalCalendar";

export const dynamic = "force-dynamic";

export default async function ProcessorsPage() {
  const user = await requireUser();
  const entitled = user.orgId
    ? await hasPlanFeature(user.orgId, "governance")
    : false;

  if (!entitled || !user.orgId) {
    return (
      <FeatureUpsell
        title="Processor & DPA Lifecycle"
        description="Track Data Processing Agreements, sub-processors and flow-down obligations for every vendor — with an expiry clock under the DPDP Act."
        upgradeTo={upgradePlanFor("governance")}
        isAdmin={hasRole(user.role, "ADMIN")}
      />
    );
  }

  const isAdmin = hasRole(user.role, "ADMIN");
  const [processors, campaigns, franchiseCount, renewals] = await Promise.all([
    getProcessorsBoard(user.orgId),
    isAdmin ? getCampaignsBoard(user.orgId) : Promise.resolve([]),
    isAdmin
      ? prisma.vendor.count({ where: { orgId: user.orgId, type: "franchise" } })
      : Promise.resolve(0),
    isAdmin ? getRenewals(user.orgId) : Promise.resolve([]),
  ]);

  return (
    <Section>
      <PageHeader
        eyebrow="Third parties"
        icon={<Users className="h-3.5 w-3.5" />}
        title="Processors & DPAs"
        subtitle="Manage Data Processing Agreements, sub-processors and flow-down obligations for your vendors."
      />

      {isAdmin && (
        <CampaignManager
          initialCampaigns={campaigns}
          franchiseCount={franchiseCount}
        />
      )}

      {isAdmin && <RenewalCalendar items={renewals} />}

      {processors.length === 0 ? (
        <div className="mt-8">
          <p className="text-muted-foreground text-sm">
            No vendors yet. Add vendors in the Governance vendor register first.
          </p>
          <Button href="/governance" className="mt-4" variant="secondary">
            Open Governance
          </Button>
        </div>
      ) : (
        <ProcessorConsole processors={processors} />
      )}
    </Section>
  );
}
