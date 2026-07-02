import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { Section, Button, StatusChip, PageHeader } from "@/components/ui";
import { GaugeRing, StatRibbon } from "@/components/ui-kit";
import { Link } from "@/i18n/navigation";
import { ArrowLeft, Goal } from "lucide-react";
import { objectivesRollup } from "@/lib/iso/objectives";
import { IsoObjectivesConsole } from "./IsoObjectivesConsole";

export const dynamic = "force-dynamic";

const arcFor = (p: number) =>
  p >= 80 ? "var(--success)" : p >= 50 ? "var(--warning)" : "var(--danger)";

export default async function IsoObjectivesPage() {
  const { orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return (
      <Section>
        <h1 className="text-3xl font-extrabold tracking-tight">
          Information Security Objectives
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

  const rows = await prisma.isoObjective.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      title: true,
      description: true,
      ownerRole: true,
      metric: true,
      unit: true,
      baseline: true,
      target: true,
      current: true,
      dueDate: true,
      status: true,
      controlCodes: true,
      lastReviewedAt: true,
    },
  });
  const rollup = objectivesRollup(rows);
  // Serialise dates for the client island.
  const objectives = rows.map((r) => ({
    ...r,
    dueDate: r.dueDate ? r.dueDate.toISOString().slice(0, 10) : null,
    lastReviewedAt: r.lastReviewedAt
      ? r.lastReviewedAt.toISOString().slice(0, 10)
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
        eyebrow="Clause 6.2 — Objectives"
        icon={<Goal className="h-4 w-4" />}
        title="Information Security Objectives"
        subtitle="Set measurable information security objectives at the relevant functions and levels (clause 6.2). Record what will be done, who is responsible, when it is due and how results are evaluated — then monitor progress toward each target."
      />

      <StatRibbon
        className="mb-4"
        lead={
          <>
            <GaugeRing
              pct={rollup.avgProgressPct}
              size={76}
              thickness={0.13}
              arc={arcFor(rollup.avgProgressPct)}
            >
              <span className="text-base font-bold tabular-nums">
                {rollup.avgProgressPct}%
              </span>
            </GaugeRing>
            <div>
              <p className="text-sm font-semibold">Avg progress</p>
              <p className="text-muted-foreground text-xs">
                across active objectives
              </p>
              <div className="mt-1.5">
                {!rollup.hasMeasurable ? (
                  <StatusChip tone="risk">
                    No measurable objective set
                  </StatusChip>
                ) : rollup.overdue > 0 ? (
                  <StatusChip tone="bad">
                    {rollup.overdue} overdue target
                    {rollup.overdue === 1 ? "" : "s"}
                  </StatusChip>
                ) : (
                  <StatusChip tone="ok">On track</StatusChip>
                )}
              </div>
            </div>
          </>
        }
        cells={[
          { label: "Objectives", value: rollup.total },
          { label: "Active", value: rollup.active },
          {
            label: "Measurable",
            value: `${rollup.measurable}/${rollup.active}`,
          },
          { label: "Achieved", value: rollup.achieved },
        ]}
      />

      <div className="mt-6">
        <IsoObjectivesConsole objectives={objectives} />
      </div>
    </div>
  );
}
