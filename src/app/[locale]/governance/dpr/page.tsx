import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { hasPlanFeature, upgradePlanFor } from "@/lib/billing";
import { getDsrRequests } from "@/lib/dsr/queries";
import { Section, PageHeader } from "@/components/ui";
import { FeatureUpsell } from "@/components/FeatureUpsell";
import { Inbox } from "lucide-react";
import { DprConsole } from "./DprConsole";

export const dynamic = "force-dynamic";

export default async function DprConsolePage() {
  const user = await requireUser();
  const entitled = user.orgId
    ? await hasPlanFeature(user.orgId, "governance")
    : false;

  if (!entitled || !user.orgId) {
    return (
      <FeatureUpsell
        isAdmin={user.role === "ADMIN" || user.role === "SUPER_ADMIN"}
        title="Data Principal Requests"
        description="Receive, track and resolve data-principal rights requests and grievances under the DPDP Act — with SLA clocks and a full audit trail."
        upgradeTo={upgradePlanFor("governance")}
      />
    );
  }

  const [requests, share] = await Promise.all([
    getDsrRequests(user.orgId),
    prisma.dsrShare.findUnique({ where: { orgId: user.orgId } }),
  ]);
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  return (
    <Section>
      <PageHeader
        eyebrow="Privacy operations"
        icon={<Inbox className="h-3.5 w-3.5" />}
        title="Data Principal Requests"
        subtitle="Rights requests and grievances under the DPDP Act — track every request against its statutory SLA."
      />
      <DprConsole
        requests={requests}
        share={{
          token: share?.token ?? null,
          enabled: share?.enabled ?? false,
        }}
        baseUrl={baseUrl}
      />
    </Section>
  );
}
