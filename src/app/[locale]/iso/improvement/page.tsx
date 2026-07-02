import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { Section, Button, StatusChip, PageHeader } from "@/components/ui";
import { GaugeRing, StatRibbon } from "@/components/ui-kit";
import { Link } from "@/i18n/navigation";
import { ArrowLeft, TrendingUp } from "lucide-react";
import { improvementRollup } from "@/lib/iso/improvement";
import { IsoImprovementConsole } from "./IsoImprovementConsole";

export const dynamic = "force-dynamic";

const arcFor = (p: number) =>
  p >= 80 ? "var(--success)" : p >= 50 ? "var(--warning)" : "var(--danger)";

export default async function IsoImprovementPage() {
  const { orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return (
      <Section>
        <h1 className="text-3xl font-extrabold tracking-tight">
          Continual Improvement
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

  const rows = await prisma.isoImprovement.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      title: true,
      description: true,
      source: true,
      benefit: true,
      outcome: true,
      ownerRole: true,
      priority: true,
      status: true,
      targetDate: true,
      completedAt: true,
    },
  });
  const rollup = improvementRollup(rows);
  const improvements = rows.map((r) => ({
    ...r,
    targetDate: r.targetDate ? r.targetDate.toISOString().slice(0, 10) : null,
    completedAt: r.completedAt
      ? r.completedAt.toISOString().slice(0, 10)
      : null,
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
        eyebrow="Clause 10.1 — Continual improvement"
        icon={<TrendingUp className="h-4 w-4" />}
        title="Continual Improvement"
        subtitle="Log the opportunities for improvement (OFIs) that continually improve the suitability, adequacy and effectiveness of the ISMS — from audits, management reviews, monitoring and suggestions. Distinct from corrective action for nonconformities (clause 10.2)."
      />

      <StatRibbon
        className="mb-4"
        lead={
          <>
            <GaugeRing
              pct={rollup.implementedPct}
              size={76}
              thickness={0.13}
              arc={arcFor(rollup.implementedPct)}
            >
              <span className="text-base font-bold tabular-nums">
                {rollup.implementedPct}%
              </span>
            </GaugeRing>
            <div>
              <p className="text-sm font-semibold">Implemented</p>
              <p className="text-muted-foreground text-xs">
                of opportunities pursued
              </p>
              <div className="mt-1.5">
                {!rollup.hasRegister ? (
                  <StatusChip tone="risk">No opportunities yet</StatusChip>
                ) : rollup.overdue > 0 ? (
                  <StatusChip tone="bad">{rollup.overdue} overdue</StatusChip>
                ) : rollup.open > 0 ? (
                  <StatusChip tone="ok">{rollup.open} in progress</StatusChip>
                ) : (
                  <StatusChip tone="ok">All closed out</StatusChip>
                )}
              </div>
            </div>
          </>
        }
        cells={[
          { label: "Opportunities", value: rollup.total },
          { label: "Open", value: rollup.open },
          { label: "Implemented", value: rollup.implemented },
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
        ]}
      />

      <div className="mt-6">
        <IsoImprovementConsole improvements={improvements} />
      </div>
    </div>
  );
}
