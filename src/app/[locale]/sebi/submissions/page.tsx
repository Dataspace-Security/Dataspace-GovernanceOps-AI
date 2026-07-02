import { Link } from "@/i18n/navigation";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { Section, Button, KPICard, PageHeader } from "@/components/ui";
import { Send } from "lucide-react";
import {
  summarizeSubmissions,
  suggestReportingAuthority,
  type SubmissionKind,
  type SubmissionStatus,
  type ReportingAuthority,
} from "@/lib/sebi/submissions";
import { SubmissionTracker, type SubmissionRow } from "./SubmissionTracker";

export const dynamic = "force-dynamic";

export default async function SebiSubmissionsPage() {
  const { orgId } = await requireOrg();

  if (!(await hasFrameworkEntitlement(orgId, "sebi_cscrf"))) {
    return (
      <Section>
        <PageHeader
          eyebrow="Submissions"
          icon={<Send className="h-3.5 w-3.5" />}
          title="SEBI Submission Tracker"
          subtitle="Add SEBI CSCRF to your plan to track statutory submissions to your reporting authority."
        />
        <Link href="/frameworks" className="mt-4 inline-block">
          <Button>Go to Framework Catalog</Button>
        </Link>
      </Section>
    );
  }

  const [submissions, profile] = await Promise.all([
    prisma.sebiSubmission.findMany({
      where: { orgId },
      orderBy: [{ dueAt: "asc" }, { createdAt: "desc" }],
    }),
    prisma.sebiProfile.findUnique({
      where: { orgId },
      select: { reType: true },
    }),
  ]);
  const now = new Date();
  const defaultAuthority: ReportingAuthority = suggestReportingAuthority(
    profile?.reType ?? "",
  );

  const rows: SubmissionRow[] = submissions.map((s) => ({
    id: s.id,
    kind: s.kind as SubmissionKind,
    periodLabel: s.periodLabel,
    reportingAuthority: s.reportingAuthority as ReportingAuthority,
    status: s.status as SubmissionStatus,
    dueAt: s.dueAt ? s.dueAt.toISOString() : null,
    submittedAt: s.submittedAt ? s.submittedAt.toISOString() : null,
    acknowledgementRef: s.acknowledgementRef,
    notes: s.notes,
  }));

  const summary = summarizeSubmissions(
    submissions.map((s) => ({
      status: s.status as SubmissionStatus,
      dueAt: s.dueAt,
    })),
    now,
  );

  return (
    <Section>
      <PageHeader
        eyebrow="Submissions"
        icon={<Send className="h-3.5 w-3.5" />}
        title="SEBI Submission Tracker"
        subtitle="Every statutory CSCRF filing and the authority it goes to — VAPT and cyber-audit reports, CCI, quarterly threat-intel, the MD/CEO declaration and exception reports. Reporting authorities follow Tables 17 & 23 (Stock Exchanges/Depositories, BASL, or SEBI)."
        actions={
          <Link href="/sebi">
            <Button variant="secondary">Back to workspace</Button>
          </Link>
        }
      />

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <KPICard label="Total" value={summary.total} />
        <KPICard
          label="Overdue"
          value={summary.overdue}
          variant={summary.overdue > 0 ? "danger" : "default"}
        />
        <KPICard label="Pending" value={summary.pending} />
        <KPICard label="Submitted" value={summary.submitted} />
        <KPICard
          label="Acknowledged"
          value={summary.acknowledged}
          variant={summary.acknowledged > 0 ? "success" : "default"}
        />
      </div>

      <SubmissionTracker rows={rows} defaultAuthority={defaultAuthority} />
    </Section>
  );
}
