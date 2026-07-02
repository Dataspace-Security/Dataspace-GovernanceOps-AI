import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { Section, Button, StatusChip, PageHeader } from "@/components/ui";
import { GaugeRing, StatRibbon } from "@/components/ui-kit";
import { Link } from "@/i18n/navigation";
import { ArrowLeft, ClipboardCheck } from "lucide-react";
import { auditRollup } from "@/lib/iso/audit";
import { IsoAuditConsole } from "./IsoAuditConsole";
import { IsoAuditPlanPanel } from "./IsoAuditPlanPanel";

export const dynamic = "force-dynamic";

const iso = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : "");

const arcFor = (p: number) =>
  p >= 80 ? "var(--success)" : p >= 50 ? "var(--warning)" : "var(--danger)";

export default async function IsoInternalAuditPage() {
  const { orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return (
      <Section>
        <h1 className="text-3xl font-extrabold tracking-tight">
          Internal Audit Program
        </h1>
        <p className="text-muted-foreground mt-2">
          ISO/IEC 27001 is not enabled for your organisation.
        </p>
        <Link href="/frameworks" className="mt-4 inline-block">
          <Button>Go to Framework Catalog</Button>
        </Link>
      </Section>
    );
  }

  const auditsRaw = await prisma.isoAudit.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
    include: { findings: { orderBy: { createdAt: "asc" } } },
  });

  const rollup = auditRollup(
    auditsRaw.map((a) => ({
      status: a.status,
      findings: a.findings.map((f) => ({ type: f.type, status: f.status })),
    })),
  );

  const audits = auditsRaw.map((a) => ({
    id: a.id,
    title: a.title,
    scope: a.scope,
    auditorName: a.auditorName,
    scheduledDate: iso(a.scheduledDate),
    status: a.status,
    findings: a.findings.map((f) => ({
      id: f.id,
      type: f.type,
      controlCode: f.controlCode,
      description: f.description,
      correction: f.correction ?? "",
      rootCause: f.rootCause ?? "",
      action: f.action ?? "",
      ownerRole: f.ownerRole ?? "",
      dueDate: iso(f.dueDate),
      status: f.status,
    })),
  }));

  const closurePct =
    rollup.totalAudits > 0
      ? Math.round((rollup.closedAudits / rollup.totalAudits) * 100)
      : 0;

  return (
    <div className="mx-auto w-full max-w-[84rem] px-4 py-7 sm:px-6">
      <Link
        href="/iso"
        className="text-muted-foreground hover:text-foreground mb-3 inline-flex items-center gap-1.5 text-sm font-medium"
      >
        <ArrowLeft className="h-4 w-4" /> ISO workspace
      </Link>

      <PageHeader
        eyebrow="Clause 9.2 — Internal Audit"
        icon={<ClipboardCheck className="h-4 w-4" />}
        title="Internal Audit Program"
        subtitle="Plan and run internal audits (clause 9.2): schedule audits, log findings, and drive corrective action (CAPA) to closure."
        actions={<IsoAuditPlanPanel />}
      />

      <StatRibbon
        className="mb-4"
        lead={
          <>
            <GaugeRing
              pct={closurePct}
              size={76}
              thickness={0.13}
              arc={arcFor(closurePct)}
            >
              <span className="text-base font-bold tabular-nums">
                {closurePct}%
              </span>
            </GaugeRing>
            <div>
              <p className="text-sm font-semibold">Audit closure</p>
              <p className="text-muted-foreground text-xs">
                audits closed of total
              </p>
              <div className="mt-1.5">
                {rollup.openMajor > 0 ? (
                  <StatusChip tone="bad">
                    {rollup.openMajor} open major NC
                    {rollup.openMajor === 1 ? "" : "s"}
                  </StatusChip>
                ) : rollup.openFindings > 0 ? (
                  <StatusChip tone="risk">
                    {rollup.openFindings} open finding
                    {rollup.openFindings === 1 ? "" : "s"}
                  </StatusChip>
                ) : rollup.totalAudits === 0 ? (
                  <StatusChip tone="idle">No audits yet</StatusChip>
                ) : (
                  <StatusChip tone="ok">Up to date</StatusChip>
                )}
              </div>
            </div>
          </>
        }
        cells={[
          { label: "Audits", value: rollup.totalAudits },
          { label: "Closed", value: rollup.closedAudits },
          {
            label: "Open findings",
            value: rollup.openFindings,
            delta:
              rollup.openMajor > 0 ? (
                <span className="text-danger text-xs font-semibold">
                  {rollup.openMajor} major
                </span>
              ) : undefined,
          },
        ]}
      />

      <div className="mt-6">
        <IsoAuditConsole audits={audits} />
      </div>
    </div>
  );
}
