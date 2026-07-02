import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { PROVIDERS } from "@/lib/connectors/registry";
import {
  effectiveCredsConfigured,
  redactedCredentials,
} from "@/lib/connectors/credentials";
import { Plug } from "lucide-react";
import { PageHeader, Section } from "@/components/ui";
import { IntegrationsPanel } from "./IntegrationsPanel";

export const dynamic = "force-dynamic";

export default async function IntegrationsPage() {
  const user = await requireRole("ADMIN");
  if (!user.orgId) redirect(`/${await getLocale()}/dashboard`);

  const connectors = await prisma.connector.findMany({
    where: { orgId: user.orgId },
    include: {
      syncRuns: { orderBy: { startedAt: "desc" }, take: 1 },
    },
  });
  const byProvider = new Map(connectors.map((c) => [c.provider, c]));

  const orgId = user.orgId;
  const rows = await Promise.all(
    PROVIDERS.map(async (p) => {
      const c = byProvider.get(p.key);
      return {
        key: p.key,
        label: p.label,
        tier: p.tier,
        kind: p.kind,
        oauth: p.oauth,
        oauthConfigured: await effectiveCredsConfigured(orgId, p.key),
        credFields: await redactedCredentials(orgId, p.key),
        connected: !!c,
        lastSyncedAt: c?.lastSyncedAt
          ? c.lastSyncedAt.toISOString().slice(0, 10)
          : null,
        lastRun: c?.syncRuns[0]
          ? {
              status: c.syncRuns[0].status,
              itemsCreated: c.syncRuns[0].itemsCreated,
            }
          : null,
      };
    }),
  );

  return (
    <Section>
      <PageHeader
        eyebrow="Integrations"
        icon={<Plug className="h-3.5 w-3.5" />}
        title="Integrations"
        subtitle="Automate evidence collection and ticketing. Providers run in mock mode until their OAuth credentials are configured — connect one to see evidence flow into your controls."
      />
      <IntegrationsPanel rows={rows} />
    </Section>
  );
}
