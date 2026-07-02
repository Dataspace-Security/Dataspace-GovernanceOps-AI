import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { Section, Button, StatusChip, PageHeader } from "@/components/ui";
import { GaugeRing, StatRibbon } from "@/components/ui-kit";
import { Link } from "@/i18n/navigation";
import { ArrowLeft, AlertTriangle } from "lucide-react";
import { buildCapaLog, capaRollup } from "@/lib/iso/capa";
import { IsoCapaBoard } from "./IsoCapaBoard";

export const dynamic = "force-dynamic";

const arcFor = (p: number) =>
  p >= 80 ? "var(--success)" : p >= 50 ? "var(--warning)" : "var(--danger)";

export default async function IsoCapaPage() {
  const { orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return (
      <Section>
        <h1 className="text-3xl font-extrabold tracking-tight">
          Nonconformities & CAPA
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

  const [internal, external] = await Promise.all([
    prisma.isoAuditFinding.findMany({
      where: { audit: { orgId } },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        controlCode: true,
        type: true,
        description: true,
        ownerRole: true,
        dueDate: true,
        status: true,
        createdAt: true,
      },
    }),
    prisma.auditFinding.findMany({
      where: { orgId, framework: "iso_27001" },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        controlCode: true,
        severity: true,
        status: true,
        title: true,
        detail: true,
        createdAt: true,
      },
    }),
  ]);

  const log = buildCapaLog(internal, external, new Date());
  const rollup = capaRollup(log);
  const closedPct =
    rollup.total > 0
      ? Math.round(((rollup.total - rollup.open) / rollup.total) * 100)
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
        eyebrow="Clause 10 — Nonconformity & corrective action"
        icon={<AlertTriangle className="h-4 w-4" />}
        title="Nonconformities & CAPA"
        subtitle="One corrective-action log (clause 10) across internal audit findings and external/certification auditor findings — drive each to closure."
      />

      <StatRibbon
        className="mb-4"
        lead={
          <>
            <GaugeRing
              pct={closedPct}
              size={76}
              thickness={0.13}
              arc={arcFor(closedPct)}
            >
              <span className="text-base font-bold tabular-nums">
                {closedPct}%
              </span>
            </GaugeRing>
            <div>
              <p className="text-sm font-semibold">Closure rate</p>
              <p className="text-muted-foreground text-xs">
                findings driven to closure
              </p>
              <div className="mt-1.5">
                {rollup.majorOpen > 0 ? (
                  <StatusChip tone="risk">
                    {rollup.majorOpen} major/high open
                  </StatusChip>
                ) : rollup.overdue > 0 ? (
                  <StatusChip tone="bad">{rollup.overdue} overdue</StatusChip>
                ) : rollup.open > 0 ? (
                  <StatusChip tone="risk">{rollup.open} open</StatusChip>
                ) : (
                  <StatusChip tone="ok">All closed</StatusChip>
                )}
              </div>
            </div>
          </>
        }
        cells={[
          { label: "Total", value: rollup.total },
          { label: "Open", value: rollup.open },
          { label: "Internal", value: rollup.internal },
          { label: "External", value: rollup.external },
        ]}
      />

      <div className="mt-6">
        <IsoCapaBoard items={log} />
      </div>
    </div>
  );
}
