import { Link } from "@/i18n/navigation";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { Section, Button, KPICard, PageHeader } from "@/components/ui";
import { ClipboardCheck } from "lucide-react";
import {
  summarizeCyberAudits,
  type CyberAuditStatus,
} from "@/lib/sebi/cyber-audit";
import { CyberAuditRegister, type CyberAuditRow } from "./CyberAuditRegister";

export const dynamic = "force-dynamic";

export default async function SebiCyberAuditPage() {
  const { orgId } = await requireOrg();

  if (!(await hasFrameworkEntitlement(orgId, "sebi_cscrf"))) {
    return (
      <Section>
        <PageHeader
          eyebrow="Cyber audit"
          icon={<ClipboardCheck className="h-3.5 w-3.5" />}
          title="SEBI Cyber-Audit Workflow"
          subtitle="Add SEBI CSCRF to your plan to track cyber audits, their statutory timelines and observation closure."
        />
        <Link href="/frameworks" className="mt-4 inline-block">
          <Button>Go to Framework Catalog</Button>
        </Link>
      </Section>
    );
  }

  const audits = await prisma.sebiCyberAudit.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
  });
  const now = new Date();

  const rows: CyberAuditRow[] = audits.map((a) => ({
    id: a.id,
    title: a.title,
    auditorName: a.auditorName,
    periodOfAudit: a.periodOfAudit,
    status: a.status as CyberAuditStatus,
    criticalSystemsCovered: a.criticalSystemsCovered,
    criticalSystemsTotal: a.criticalSystemsTotal,
    nonCriticalSampled: a.nonCriticalSampled,
    nonCriticalTotal: a.nonCriticalTotal,
    completedAt: a.completedAt ? a.completedAt.toISOString() : null,
    reportSubmittedAt: a.reportSubmittedAt
      ? a.reportSubmittedAt.toISOString()
      : null,
    itCommitteeApprovedAt: a.itCommitteeApprovedAt
      ? a.itCommitteeApprovedAt.toISOString()
      : null,
    followOnAuditAt: a.followOnAuditAt ? a.followOnAuditAt.toISOString() : null,
    mdCeoDeclaredAt: a.mdCeoDeclaredAt ? a.mdCeoDeclaredAt.toISOString() : null,
    identified: {
      critical: a.identifiedCritical,
      high: a.identifiedHigh,
      medium: a.identifiedMedium,
      low: a.identifiedLow,
    },
    open: {
      critical: a.openCritical,
      high: a.openHigh,
      medium: a.openMedium,
      low: a.openLow,
    },
    notes: a.notes,
  }));

  const summary = summarizeCyberAudits(
    audits.map((a) => ({
      status: a.status as CyberAuditStatus,
      completedAt: a.completedAt,
      reportSubmittedAt: a.reportSubmittedAt,
      followOnAuditAt: a.followOnAuditAt,
      open: {
        critical: a.openCritical,
        high: a.openHigh,
        medium: a.openMedium,
        low: a.openLow,
      },
    })),
    now,
  );

  return (
    <Section>
      <PageHeader
        eyebrow="Cyber audit"
        icon={<ClipboardCheck className="h-3.5 w-3.5" />}
        title="SEBI Cyber-Audit Workflow"
        subtitle="CSCRF compliance cyber audits (§4.4 / Annexure-B) — the CERT-In empanelled auditor, system coverage (100% critical, 25% non-critical sample), the statutory timeline (report ≤1 month, closure ≤3 months, follow-on audit ≤5 months per Table 22), the MD/CEO declaration and observation closure by criticality."
        actions={
          <Link href="/sebi">
            <Button variant="secondary">Back to workspace</Button>
          </Link>
        }
      />

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KPICard label="Audits" value={summary.total} />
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

      <CyberAuditRegister rows={rows} />
    </Section>
  );
}
