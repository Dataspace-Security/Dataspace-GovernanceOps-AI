import { requireRole } from "@/lib/session";
import { PageHeader } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function AdminContentPage() {
  await requireRole("ADMIN");

  return (
    <div>
      <PageHeader
        eyebrow="CMS"
        title="Content"
        subtitle="Course and module management coming soon."
      />
      <div className="mt-6 text-sm text-muted-foreground">
        Content is managed through the framework catalog and onboarding
        flows. The course editor will be available in a future release.
      </div>
    </div>
  );
}
