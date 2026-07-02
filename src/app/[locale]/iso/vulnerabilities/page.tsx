import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { Section, Button, StatusChip, PageHeader } from "@/components/ui";
import { GaugeRing, StatRibbon } from "@/components/ui-kit";
import { Link } from "@/i18n/navigation";
import { ArrowLeft, Bug } from "lucide-react";
import { vulnRollup, vulnOverdue } from "@/lib/iso/vulnerability";
import { IsoVulnerabilityConsole } from "./IsoVulnerabilityConsole";

export const dynamic = "force-dynamic";

const arcFor = (p: number) =>
  p >= 80 ? "var(--success)" : p >= 50 ? "var(--warning)" : "var(--danger)";

export default async function IsoVulnerabilitiesPage() {
  const { orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return (
      <Section>
        <h1 className="text-3xl font-extrabold tracking-tight">
          Vulnerabilities, Patching & Backup Tests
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

  const now = new Date();
  const rows = await prisma.isoVulnerability.findMany({
    where: { orgId },
    orderBy: [{ createdAt: "desc" }],
    select: {
      id: true,
      title: true,
      category: true,
      severity: true,
      source: true,
      reference: true,
      affectedAsset: true,
      ownerRole: true,
      status: true,
      dueDate: true,
      controlCodes: true,
      notes: true,
    },
  });
  const rollup = vulnRollup(rows, now);
  const items = rows.map((r) => ({
    ...r,
    dueDate: r.dueDate ? r.dueDate.toISOString().slice(0, 10) : null,
    overdue: vulnOverdue(r.dueDate, r.status, now),
  }));

  return (
    <div className="mx-auto w-full max-w-[84rem] px-4 py-7 sm:px-6">
      <Link
        href="/iso"
        className="text-muted-foreground hover:text-foreground mb-3 inline-flex items-center gap-1.5 text-sm font-medium"
      >
        <ArrowLeft className="h-4 w-4" /> ISO workspace
      </Link>

      <PageHeader
        eyebrow="Annex A 8.8 / 8.13 — Vulnerabilities, patching & backups"
        icon={<Bug className="h-4 w-4" />}
        title="Vulnerabilities, Patching & Backup Tests"
        subtitle="Track technical vulnerabilities and patches to closure against a severity-driven remediation SLA (A.8.8), and keep backup restore-tests current (A.8.13). Critical findings should be remediated fastest; overdue items surface on the ISMS calendar."
      />

      <StatRibbon
        className="mb-4"
        lead={
          <>
            <GaugeRing
              pct={rollup.resolvedPct}
              size={76}
              thickness={0.13}
              arc={arcFor(rollup.resolvedPct)}
            >
              <span className="text-base font-bold tabular-nums">
                {rollup.resolvedPct}%
              </span>
            </GaugeRing>
            <div>
              <p className="text-sm font-semibold">Resolved</p>
              <p className="text-muted-foreground text-xs">of items pursued</p>
              <div className="mt-1.5">
                {!rollup.hasRegister ? (
                  <StatusChip tone="risk">No items yet</StatusChip>
                ) : rollup.overdue > 0 ? (
                  <StatusChip tone="bad">{rollup.overdue} overdue</StatusChip>
                ) : rollup.openElevated > 0 ? (
                  <StatusChip tone="risk">
                    {rollup.openElevated} critical/high open
                  </StatusChip>
                ) : rollup.open > 0 ? (
                  <StatusChip tone="ok">{rollup.open} in progress</StatusChip>
                ) : (
                  <StatusChip tone="ok">All resolved</StatusChip>
                )}
              </div>
            </div>
          </>
        }
        cells={[
          { label: "Open", value: rollup.open },
          { label: "Critical / high open", value: rollup.openElevated },
          {
            label: "Overdue",
            value: rollup.overdue,
            delta:
              rollup.overdue > 0 ? (
                <span className="text-danger text-xs font-semibold">
                  action
                </span>
              ) : undefined,
          },
          { label: "Backup tests open", value: rollup.openBackups },
        ]}
      />

      <div className="mt-6">
        <IsoVulnerabilityConsole items={items} />
      </div>
    </div>
  );
}
