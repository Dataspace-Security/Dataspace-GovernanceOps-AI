import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/**
 * Control library (Roadmap / All controls / Coverage matrix) now lives on the
 * assessment detail under Assessments. Keep /controls as a stable bookmark that
 * deep-links to the latest assessment (or the assessments list).
 */
export default async function ControlsPage() {
  const user = await requireUser();
  const locale = await getLocale();

  if (user.orgId) {
    const latest = await prisma.assessment.findFirst({
      where: { orgId: user.orgId, frameworkIds: { has: "dpdp" } },
      orderBy: { createdAt: "desc" },
      select: { id: true },
    });
    if (latest) redirect(`/${locale}/compliance/${latest.id}`);
  }

  redirect(`/${locale}/compliance`);
}
