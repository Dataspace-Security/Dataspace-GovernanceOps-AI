import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { KeyRound } from "lucide-react";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { purchasableProducts } from "@/lib/framework-catalog";
import { PageHeader } from "@/components/ui";
import { ConsultantLicensesManager } from "./ConsultantLicensesManager";

export const dynamic = "force-dynamic";

export default async function ConsultantLicensesPage() {
  const user = await requireRole("ADMIN");
  const locale = await getLocale();
  if (user.role !== "SUPER_ADMIN") redirect(`/${locale}/admin`);

  const [consultants, engagements, licenses, consultantEnts] =
    await Promise.all([
      prisma.user.findMany({
        where: { role: "CONSULTANT" },
        select: {
          id: true,
          name: true,
          email: true,
          consultantMaxClients: true,
        },
        orderBy: { email: "asc" },
      }),
      prisma.clientEngagement.findMany({
        where: { status: "active" },
        include: { clientOrg: { select: { id: true, name: true } } },
      }),
      prisma.consultantLicense.findMany(),
      prisma.frameworkEntitlement.findMany({
        where: { source: "consultant" },
        select: { orgId: true, frameworkKey: true },
      }),
    ]);

  // Active-client count per consultant (for the capacity meter).
  const clientCount = new Map<string, number>();
  for (const e of engagements) {
    clientCount.set(
      e.consultantUserId,
      (clientCount.get(e.consultantUserId) ?? 0) + 1,
    );
  }

  return (
    <div>
      <PageHeader
        eyebrow="Licensing"
        icon={<KeyRound className="h-3.5 w-3.5" />}
        title="Framework Licensing"
        subtitle="Issue framework seats to a consultant, then assign frameworks to the client organisations they're engaged with. Each assignment consumes a seat and grants that client access."
      />

      <ConsultantLicensesManager
        consultants={consultants.map((c) => ({
          id: c.id,
          label: c.name ? `${c.name} (${c.email})` : c.email,
          maxClients: c.consultantMaxClients,
          activeClients: clientCount.get(c.id) ?? 0,
        }))}
        products={purchasableProducts().map((p) => ({
          key: p.key,
          name: p.name,
        }))}
        engagements={engagements.map((e) => ({
          consultantUserId: e.consultantUserId,
          clientOrgId: e.clientOrg.id,
          clientName: e.clientOrg.name,
        }))}
        licenses={licenses.map((l) => ({
          consultantUserId: l.consultantUserId,
          frameworkKey: l.frameworkKey,
          seatsTotal: l.seatsTotal,
          seatsUsed: l.seatsUsed,
        }))}
        assigned={consultantEnts.map((e) => `${e.orgId}:${e.frameworkKey}`)}
      />
    </div>
  );
}
