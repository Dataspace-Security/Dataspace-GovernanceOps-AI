import { Link } from "@/i18n/navigation";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { Section, Button, KPICard, PageHeader } from "@/components/ui";
import { AlertTriangle } from "lucide-react";
import {
  summarizeExceptions,
  type ExceptionSource,
  type ExceptionCategory,
} from "@/lib/sebi/exceptions";
import { ExceptionRegister, type ExceptionRow } from "./ExceptionRegister";

export const dynamic = "force-dynamic";

export default async function SebiExceptionsPage() {
  const { orgId } = await requireOrg();

  if (!(await hasFrameworkEntitlement(orgId, "sebi_cscrf"))) {
    return (
      <Section>
        <PageHeader
          eyebrow="Exceptions"
          icon={<AlertTriangle className="h-3.5 w-3.5" />}
          title="SEBI Exception Register"
          subtitle="Add SEBI CSCRF to your plan to track open observations and exceptions."
        />
        <Link href="/frameworks" className="mt-4 inline-block">
          <Button>Go to Framework Catalog</Button>
        </Link>
      </Section>
    );
  }

  const exceptions = await prisma.sebiException.findMany({
    where: { orgId },
    orderBy: [{ closed: "asc" }, { createdAt: "desc" }],
  });
  const now = new Date();

  const rows: ExceptionRow[] = exceptions.map((e) => ({
    id: e.id,
    title: e.title,
    source: e.source as ExceptionSource,
    category: e.category as ExceptionCategory,
    riskRating: e.riskRating,
    boardApproved: e.boardApproved,
    approvedTimeline: e.approvedTimeline
      ? e.approvedTimeline.toISOString()
      : null,
    closed: e.closed,
    description: e.description,
    notes: e.notes,
  }));

  const summary = summarizeExceptions(
    exceptions.map((e) => ({
      closed: e.closed,
      boardApproved: e.boardApproved,
      approvedTimeline: e.approvedTimeline,
      riskRating: e.riskRating,
    })),
    now,
  );

  return (
    <Section>
      <PageHeader
        eyebrow="Exceptions"
        icon={<AlertTriangle className="h-3.5 w-3.5" />}
        title="SEBI Exception Register"
        subtitle="Open observations after follow-on cyber audit / VAPT (§4.4, Box Item 2). Each is categorised per Table 20, placed before the IT Committee, and closed against a Board-approved timeline."
        actions={
          <Link href="/sebi">
            <Button variant="secondary">Back to workspace</Button>
          </Link>
        }
      />

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KPICard label="Open exceptions" value={summary.open} />
        <KPICard
          label="Open critical/high"
          value={summary.openHighRisk}
          variant={summary.openHighRisk > 0 ? "danger" : "default"}
        />
        <KPICard
          label="Awaiting board approval"
          value={summary.unapproved}
          variant={summary.unapproved > 0 ? "warning" : "default"}
        />
        <KPICard
          label="Past approved timeline"
          value={summary.overdue}
          variant={summary.overdue > 0 ? "danger" : "default"}
        />
      </div>

      <ExceptionRegister rows={rows} />
    </Section>
  );
}
