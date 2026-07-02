import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { Handshake } from "lucide-react";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/ui";
import { EngagementsManager } from "./EngagementsManager";

export const dynamic = "force-dynamic";

export default async function AdminEngagementsPage() {
  const user = await requireRole("ADMIN");
  const locale = await getLocale();
  // Engagements are cross-tenant — Super Admin only.
  if (user.role !== "SUPER_ADMIN") {
    redirect(`/${locale}/admin`);
  }

  const [consultants, orgs, engagements] = await Promise.all([
    prisma.user.findMany({
      where: { role: "CONSULTANT" },
      select: { id: true, name: true, email: true },
      orderBy: { email: "asc" },
    }),
    prisma.organization.findMany({
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.clientEngagement.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        consultant: { select: { name: true, email: true } },
        clientOrg: { select: { name: true } },
      },
    }),
  ]);

  return (
    <div>
      <PageHeader
        eyebrow="Consulting"
        icon={<Handshake className="h-3.5 w-3.5" />}
        title="Consultant engagements"
        subtitle={
          <>
            Link a consultant to an existing client organisation. Each
            engagement grants that consultant access to the client&apos;s
            governance program.
          </>
        }
      />

      <EngagementsManager
        consultants={consultants.map((c) => ({
          id: c.id,
          label: c.name ? `${c.name} (${c.email})` : c.email,
        }))}
        orgs={orgs}
        initialEngagements={engagements.map((e) => ({
          id: e.id,
          consultant: e.consultant.name ?? e.consultant.email,
          client: e.clientOrg.name,
          status: e.status,
          createdAt: e.createdAt.toISOString().slice(0, 10),
        }))}
      />
    </div>
  );
}
