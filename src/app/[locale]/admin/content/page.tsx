import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function AdminContentPage() {
  const admin = await requireRole("ADMIN");

  const [courses, modules] = await Promise.all([
    prisma.course.count(),
    prisma.module.count(),
  ]);

  return (
    <div>
      <PageHeader
        eyebrow="CMS"
        title="Content"
        subtitle={`${courses} courses, ${modules} modules across the platform.`}
      />
      <div className="mt-6 text-sm text-muted-foreground">
        Course and module editor coming soon. Content is managed through the
        framework catalog and onboarding flows.
      </div>
    </div>
  );
}
