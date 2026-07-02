import { Link } from "@/i18n/navigation";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { Section, Button, KPICard, PageHeader } from "@/components/ui";
import { ShieldCheck } from "lucide-react";
import { summarizeVapt, type VaptStatus } from "@/lib/sebi/vapt";
import { VaptRegister, type VaptRow } from "./VaptRegister";

export const dynamic = "force-dynamic";

export default async function SebiVaptPage() {
  const { orgId } = await requireOrg();

  if (!(await hasFrameworkEntitlement(orgId, "sebi_cscrf"))) {
    return (
      <Section>
        <PageHeader
          eyebrow="VAPT"
          icon={<ShieldCheck className="h-3.5 w-3.5" />}
          title="SEBI VAPT Register"
          subtitle="Add SEBI CSCRF to your plan to track VAPT engagements, their statutory timelines and vulnerability closure."
        />
        <Link href="/frameworks" className="mt-4 inline-block">
          <Button>Go to Framework Catalog</Button>
        </Link>
      </Section>
    );
  }

  const engagements = await prisma.sebiVaptEngagement.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
  });
  const now = new Date();

  const rows: VaptRow[] = engagements.map((e) => ({
    id: e.id,
    title: e.title,
    auditorName: e.auditorName,
    periodOfAudit: e.periodOfAudit,
    scopeTypes: e.scopeTypes,
    status: e.status as VaptStatus,
    completedAt: e.completedAt ? e.completedAt.toISOString() : null,
    reportSubmittedAt: e.reportSubmittedAt
      ? e.reportSubmittedAt.toISOString()
      : null,
    itCommitteeApprovedAt: e.itCommitteeApprovedAt
      ? e.itCommitteeApprovedAt.toISOString()
      : null,
    revalidatedAt: e.revalidatedAt ? e.revalidatedAt.toISOString() : null,
    identified: {
      critical: e.identifiedCritical,
      high: e.identifiedHigh,
      medium: e.identifiedMedium,
      low: e.identifiedLow,
    },
    open: {
      critical: e.openCritical,
      high: e.openHigh,
      medium: e.openMedium,
      low: e.openLow,
    },
    notes: e.notes,
    reportFileName: e.reportFileName,
    reportUploadedAt: e.reportUploadedAt
      ? e.reportUploadedAt.toISOString()
      : null,
  }));

  const summary = summarizeVapt(
    engagements.map((e) => ({
      status: e.status as VaptStatus,
      completedAt: e.completedAt,
      reportSubmittedAt: e.reportSubmittedAt,
      revalidatedAt: e.revalidatedAt,
      open: {
        critical: e.openCritical,
        high: e.openHigh,
        medium: e.openMedium,
        low: e.openLow,
      },
    })),
    now,
  );

  return (
    <Section>
      <PageHeader
        eyebrow="VAPT"
        icon={<ShieldCheck className="h-3.5 w-3.5" />}
        title="SEBI VAPT Register"
        subtitle="Vulnerability Assessment & Penetration Testing engagements (DE.CM.S5 / §4.3) — scope, the CERT-In empanelled auditor, the statutory timeline (report ≤1 month, closure ≤3 months, revalidation ≤5 months per Table 19) and vulnerability closure by severity."
        actions={
          <Link href="/sebi">
            <Button variant="secondary">Back to workspace</Button>
          </Link>
        }
      />

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KPICard label="Engagements" value={summary.total} />
        <KPICard label="Open (not closed)" value={summary.open} />
        <KPICard
          label="Open critical"
          value={summary.openCritical}
          variant={summary.openCritical > 0 ? "danger" : "default"}
        />
        <KPICard
          label="With overdue deadline"
          value={summary.overdue}
          variant={summary.overdue > 0 ? "warning" : "default"}
        />
      </div>

      <VaptRegister rows={rows} />
    </Section>
  );
}
