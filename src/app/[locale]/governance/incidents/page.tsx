import { requireUser } from "@/lib/session";
import { hasPlanFeature, upgradePlanFor } from "@/lib/billing";
import { getIncidents } from "@/lib/incident/queries";
import { Section, PageHeader } from "@/components/ui";
import { FeatureUpsell } from "@/components/FeatureUpsell";
import { ShieldAlert } from "lucide-react";
import { IncidentConsole } from "./IncidentConsole";

export const dynamic = "force-dynamic";

export default async function IncidentsPage() {
  const user = await requireUser();
  const entitled = user.orgId
    ? await hasPlanFeature(user.orgId, "governance")
    : false;

  if (!entitled || !user.orgId) {
    return (
      <FeatureUpsell
        isAdmin={user.role === "ADMIN" || user.role === "SUPER_ADMIN"}
        title="Breach & Incident Management"
        description="Log personal-data breaches, run the DPDP 72-hour Board-notification clock, notify affected principals, and keep a full audit trail."
        upgradeTo={upgradePlanFor("governance")}
      />
    );
  }

  const incidents = await getIncidents(user.orgId);

  return (
    <Section>
      <PageHeader
        eyebrow="Breach response"
        icon={<ShieldAlert className="h-3.5 w-3.5" />}
        title="Breach & Incidents"
        subtitle="Log and manage personal-data breaches against the DPDP 72-hour Board-notification clock."
      />
      <IncidentConsole incidents={incidents} />
    </Section>
  );
}
