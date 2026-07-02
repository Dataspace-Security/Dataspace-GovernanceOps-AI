import { ShieldCheck } from "lucide-react";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { Card, PageHeader } from "@/components/ui";
import { AuditorManager } from "./AuditorManager";

export const dynamic = "force-dynamic";

/**
 * Admin surface to invite read-only external auditors into the admin's own org,
 * scoped to specific frameworks (per-org invite model). Org Admin+.
 */
export default async function AdminAuditorsPage() {
  const user = await requireRole("ADMIN");
  const orgId = user.orgId ?? null;

  const auditors = orgId
    ? (
        await prisma.user.findMany({
          where: { orgId, role: "EXTERNAL_AUDITOR" },
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            email: true,
            name: true,
            auditorScopes: { select: { framework: true } },
          },
        })
      )
        .map((a) => ({
          id: a.id,
          email: a.email,
          name: a.name,
          frameworks: a.auditorScopes.map((s) => s.framework),
        }))
        .filter((a) => a.frameworks.length > 0)
    : [];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="External auditors"
        icon={<ShieldCheck className="h-3.5 w-3.5" />}
        title="External auditors"
        subtitle="Invite a read-only auditor and scope them to specific frameworks. They sign in to a dedicated audit portal and can see the controls, gaps and evidence for those frameworks, and record findings — nothing else."
      />

      {!orgId ? (
        <Card>
          <p className="text-muted-foreground text-sm">
            Your account isn&apos;t attached to an organisation, so there&apos;s
            nothing to audit.
          </p>
        </Card>
      ) : (
        <AuditorManager auditors={auditors} />
      )}
    </div>
  );
}
