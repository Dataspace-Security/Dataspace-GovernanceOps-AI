import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { Library } from "lucide-react";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/ui";
import { LibraryManager } from "./LibraryManager";

export const dynamic = "force-dynamic";

export default async function AdminLibraryPage() {
  const admin = await requireRole("ADMIN");
  if (admin.role !== "SUPER_ADMIN") {
    redirect(`/${await getLocale()}/admin`);
  }

  const [frameworks, controls, plans] = await Promise.all([
    prisma.framework.findMany({
      orderBy: { key: "asc" },
      select: {
        id: true,
        key: true,
        name: true,
        version: true,
        isActive: true,
        planTier: true,
        _count: { select: { mappings: true } },
      },
    }),
    prisma.universalControl.findMany({
      orderBy: [{ category: "asc" }, { code: "asc" }],
      select: {
        id: true,
        code: true,
        category: true,
        title: true,
        riskWeight: true,
        mappings: {
          select: { reference: true, framework: { select: { key: true } } },
        },
      },
    }),
    prisma.plan.findMany({
      orderBy: { priceMonthly: "asc" },
      select: {
        id: true,
        key: true,
        name: true,
        priceMonthly: true,
        priceAnnual: true,
        seatLimit: true,
      },
    }),
  ]);

  return (
    <div>
      <PageHeader
        eyebrow="Content"
        icon={<Library className="h-3.5 w-3.5" />}
        title="Control library"
        subtitle="Manage the universal control library, frameworks and plans. The crosswalk is data — changes here re-score every future assessment."
      />
      <LibraryManager
        frameworks={frameworks.map((f) => ({
          ...f,
          mappingCount: f._count.mappings,
        }))}
        controls={controls.map((c) => ({
          id: c.id,
          code: c.code,
          category: c.category,
          title: c.title,
          riskWeight: c.riskWeight,
          frameworks: c.mappings.map((m) => m.framework.key),
        }))}
        plans={plans}
      />
    </div>
  );
}
