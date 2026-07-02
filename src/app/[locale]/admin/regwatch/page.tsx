import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { Rss } from "lucide-react";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/ui";
import { RegWatchAdmin } from "./RegWatchAdmin";

export const dynamic = "force-dynamic";

export default async function AdminRegWatchPage() {
  const admin = await requireRole("ADMIN");
  if (admin.role !== "SUPER_ADMIN") {
    redirect(`/${await getLocale()}/admin`);
  }

  const [updates, frameworks, controls] = await Promise.all([
    prisma.regulatoryUpdate.findMany({
      orderBy: { publishedAt: "desc" },
      include: {
        framework: { select: { key: true } },
        impactedControls: { select: { code: true } },
      },
    }),
    prisma.framework.findMany({
      where: { isActive: true },
      orderBy: { key: "asc" },
      select: { key: true, name: true },
    }),
    prisma.universalControl.findMany({
      orderBy: { code: "asc" },
      select: { code: true, title: true },
    }),
  ]);

  return (
    <div>
      <PageHeader
        eyebrow="Regulatory feed"
        icon={<Rss className="h-3.5 w-3.5" />}
        title="Regulatory Watch"
        subtitle="Publish regulator updates and tag the controls they impact. Tagged controls drive customers' impact alerts and re-assessment prompts."
      />
      <RegWatchAdmin
        updates={updates.map((u) => ({
          id: u.id,
          title: u.title,
          source: u.source,
          status: u.status,
          frameworkKey: u.framework.key,
          publishedAt: u.publishedAt.toISOString().slice(0, 10),
          impactedCodes: u.impactedControls.map((c) => c.code),
        }))}
        frameworks={frameworks}
        controls={controls}
      />
    </div>
  );
}
