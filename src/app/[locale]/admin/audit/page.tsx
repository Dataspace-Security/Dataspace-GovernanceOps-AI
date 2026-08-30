import { redirect } from "next/navigation";
import { requireRole } from "@/lib/session";
import { PageHeader } from "@/components/ui";
import { LoggerEventsViewer } from "@/components/admin/logger-events-viewer";

export default async function AdminAuditPage({
  searchParams,
}: {
  searchParams: Promise<{
    type?: string;
    search?: string;
    page?: string;
  }>;
}) {
  await requireRole("ADMIN");

  const sp = await searchParams;

  return (
    <div>
      <PageHeader
        eyebrow="Compliance"
        title="Audit log"
        subtitle="Cross-module activity: audit log, DSR, incidents, DPIA, consent events, retention actions."
      />
      <LoggerEventsViewer
        initialType={sp.type}
        initialSearch={sp.search}
        initialPage={sp.page ? Number(sp.page) : 1}
      />
    </div>
  );
}
