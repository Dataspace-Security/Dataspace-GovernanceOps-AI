import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { Section, Button, StatusChip, PageHeader } from "@/components/ui";
import { GaugeRing, StatRibbon } from "@/components/ui-kit";
import { Link } from "@/i18n/navigation";
import { ArrowLeft, GitPullRequestArrow } from "lucide-react";
import { changeRollup } from "@/lib/iso/changes";
import { IsoChangesConsole } from "./IsoChangesConsole";

export const dynamic = "force-dynamic";

const arcFor = (p: number) =>
  p >= 80 ? "var(--success)" : p >= 50 ? "var(--warning)" : "var(--danger)";

export default async function IsoChangesPage() {
  const { orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return (
      <Section>
        <h1 className="text-3xl font-extrabold tracking-tight">ISMS Changes</h1>
        <p className="text-muted-foreground mt-2">
          ISO/IEC 27001 is not enabled for your organisation.
        </p>
        <Link href="/frameworks" className="mt-4 inline-block">
          <Button>Go to Framework Catalog</Button>
        </Link>
      </Section>
    );
  }

  const rows = await prisma.isoChange.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      title: true,
      description: true,
      reason: true,
      impact: true,
      changeType: true,
      ownerRole: true,
      status: true,
      controlCodes: true,
      targetDate: true,
      implementedAt: true,
    },
  });
  const rollup = changeRollup(rows);
  // Serialise dates for the client island.
  const changes = rows.map((r) => ({
    ...r,
    targetDate: r.targetDate ? r.targetDate.toISOString().slice(0, 10) : null,
    implementedAt: r.implementedAt
      ? r.implementedAt.toISOString().slice(0, 10)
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
        eyebrow="Clause 6.3 — Planning of changes"
        icon={<GitPullRequestArrow className="h-4 w-4" />}
        title="ISMS Change Log"
        subtitle="When the organisation determines a need for change to the ISMS, the change is carried out in a planned manner (clause 6.3). Record each planned change, assess its impact, and track it through to implementation."
      />

      <StatRibbon
        className="mb-4"
        lead={
          <>
            <GaugeRing
              pct={rollup.assessedPct}
              size={76}
              thickness={0.13}
              arc={arcFor(rollup.assessedPct)}
            >
              <span className="text-base font-bold tabular-nums">
                {rollup.assessedPct}%
              </span>
            </GaugeRing>
            <div>
              <p className="text-sm font-semibold">Impact assessed</p>
              <p className="text-muted-foreground text-xs">of active changes</p>
              <div className="mt-1.5">
                {!rollup.hasLog ? (
                  <StatusChip tone="risk">No changes logged</StatusChip>
                ) : rollup.active > rollup.withImpact ? (
                  <StatusChip tone="bad">
                    {rollup.active - rollup.withImpact} without an impact
                    assessment
                  </StatusChip>
                ) : (
                  <StatusChip tone="ok">All assessed</StatusChip>
                )}
              </div>
            </div>
          </>
        }
        cells={[
          { label: "Changes", value: rollup.total },
          { label: "Open", value: rollup.open },
          { label: "Implemented", value: rollup.implemented },
          {
            label: "Impact assessed",
            value: `${rollup.withImpact}/${rollup.active}`,
          },
        ]}
      />

      <div className="mt-6">
        <IsoChangesConsole changes={changes} />
      </div>
    </div>
  );
}
