import { requireRole } from "@/lib/session";
import { PageHeader } from "@/components/ui";
import { LoggerEventsViewer } from "@/components/admin/logger-events-viewer";

export const dynamic = "force-dynamic";

export default async function AdminLoggerPage() {
  await requireRole("ADMIN");

  return (
    <div>
      <PageHeader
        eyebrow="Compliance"
        title="System logs"
        subtitle="Backend logs, errors, and domain events across all clinics."
      />
      <LoggerEventsViewer
        initialType=""
        initialSearch=""
        initialPage={1}
      />
    </div>
  );
}
