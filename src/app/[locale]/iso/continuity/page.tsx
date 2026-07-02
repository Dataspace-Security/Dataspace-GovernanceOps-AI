import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { Section, Button, StatusChip, PageHeader } from "@/components/ui";
import { GaugeRing, StatRibbon } from "@/components/ui-kit";
import { Link } from "@/i18n/navigation";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import {
  continuityRollup,
  isContinuityTestOverdue,
  nextContinuityTestDue,
} from "@/lib/iso/continuity";
import { IsoContinuityConsole } from "./IsoContinuityConsole";

export const dynamic = "force-dynamic";

const arcFor = (p: number) =>
  p >= 80 ? "var(--success)" : p >= 50 ? "var(--warning)" : "var(--danger)";

export default async function IsoContinuityPage() {
  const { orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return (
      <Section>
        <h1 className="text-3xl font-extrabold tracking-tight">
          Business Continuity & ICT Readiness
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
  const rows = await prisma.isoContinuityPlan.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      planType: true,
      criticality: true,
      description: true,
      rtoHours: true,
      rpoHours: true,
      strategy: true,
      ownerRole: true,
      lastTestedAt: true,
      testCadence: true,
      controlCodes: true,
      status: true,
    },
  });
  const rollup = continuityRollup(rows, now);
  const plans = rows.map((r) => {
    const nextDue = nextContinuityTestDue(r.lastTestedAt, r.testCadence, now);
    return {
      ...r,
      lastTestedAt: r.lastTestedAt
        ? r.lastTestedAt.toISOString().slice(0, 10)
        : null,
      nextTestDue: nextDue ? nextDue.toISOString().slice(0, 10) : null,
      testOverdue: isContinuityTestOverdue(r, now),
    };
  });

  return (
    <div className="mx-auto w-full max-w-[84rem] px-4 py-7 sm:px-6">
      <Link
        href="/iso"
        className="text-muted-foreground hover:text-foreground mb-3 inline-flex items-center gap-1.5 text-sm font-medium"
      >
        <ArrowLeft className="h-4 w-4" /> ISO workspace
      </Link>

      <PageHeader
        eyebrow="Annex A 5.29 / 5.30 — Continuity & ICT readiness"
        icon={<ShieldAlert className="h-4 w-4" />}
        title="Business Continuity & ICT Readiness"
        subtitle="Maintain information security during disruption (A.5.29) and plan, implement and TEST ICT readiness for business continuity (A.5.30). Record recovery objectives (RTO/RPO) per critical process or ICT service and keep the continuity tests current."
      />

      <StatRibbon
        className="mb-4"
        lead={
          <>
            <GaugeRing
              pct={rollup.testedPct}
              size={76}
              thickness={0.13}
              arc={arcFor(rollup.testedPct)}
            >
              <span className="text-base font-bold tabular-nums">
                {rollup.testedPct}%
              </span>
            </GaugeRing>
            <div>
              <p className="text-sm font-semibold">Tested</p>
              <p className="text-muted-foreground text-xs">
                of active plans (5.30)
              </p>
              <div className="mt-1.5">
                {!rollup.hasRegister ? (
                  <StatusChip tone="risk">No plans yet</StatusChip>
                ) : rollup.overdueTests > 0 ? (
                  <StatusChip tone="bad">
                    {rollup.overdueTests} test(s) overdue
                  </StatusChip>
                ) : rollup.untested > 0 ? (
                  <StatusChip tone="risk">
                    {rollup.untested} never tested
                  </StatusChip>
                ) : (
                  <StatusChip tone="ok">All plans tested</StatusChip>
                )}
              </div>
            </div>
          </>
        }
        cells={[
          { label: "Plans", value: rollup.active },
          { label: "Critical / high", value: rollup.critical },
          { label: "Tested", value: rollup.tested },
          {
            label: "Tests overdue",
            value: rollup.overdueTests,
            delta:
              rollup.overdueTests > 0 ? (
                <span className="text-danger text-xs font-semibold">
                  action
                </span>
              ) : undefined,
          },
        ]}
      />

      <div className="mt-6">
        <IsoContinuityConsole plans={plans} />
      </div>
    </div>
  );
}
