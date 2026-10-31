import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { Section, Button, StatusChip, PageHeader } from "@/components/ui";
import { GaugeRing, StatRibbon } from "@/components/ui-kit";
import { Link } from "@/i18n/navigation";
import { ArrowLeft, Network, Download, AlertTriangle } from "lucide-react";
import { riskRollup, riskAcceptanceRollup } from "@/lib/iso/risk";
import { riskHeatMap } from "@/lib/iso/risk-heatmap";
import { burndownSeries } from "@/lib/iso/risk-burndown";
import { IsoRiskExplorer } from "./IsoRiskExplorer";
import { IsoRiskHeatMap } from "./IsoRiskHeatMap";
import { IsoRiskBurndown } from "./IsoRiskBurndown";
import { IsoAssetRiskButton } from "./IsoAssetRiskButton";

export const dynamic = "force-dynamic";

const arcFor = (p: number) =>
  p >= 80 ? "var(--success)" : p >= 50 ? "var(--warning)" : "var(--danger)";

export default async function IsoRisksPage() {
  const { orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return (
      <Section>
        <h1 className="text-3xl font-extrabold tracking-tight">
          Risk Register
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

  const rows = await prisma.isoRiskItem.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      title: true,
      asset: true,
      likelihood: true,
      impact: true,
      treatment: true,
      controlCodes: true,
      ownerRole: true,
      status: true,
      residualLikelihood: true,
      residualImpact: true,
      acceptedBy: true,
      acceptedAt: true,
    },
  });
  const rollup = riskRollup(rows);
  const acceptance = riskAcceptanceRollup(rows);
  const heat = riskHeatMap(rows);
  const snapshots = await prisma.isoRiskSnapshot.findMany({
    where: { orgId },
    orderBy: { capturedAt: "asc" },
    take: 24,
  });
  const burndown = burndownSeries(
    snapshots.map((s) => ({
      capturedAt: s.capturedAt.toISOString(),
      openTotal: s.openTotal,
      untreated: s.untreated,
      low: s.low,
      medium: s.medium,
      high: s.high,
      critical: s.critical,
      residualRecorded: s.residualRecorded,
      residualAccepted: s.residualAccepted,
    })),
  );
  // Serialise dates for the client island.
  const risks = rows.map((r) => ({
    ...r,
    acceptedAt: r.acceptedAt ? r.acceptedAt.toISOString().slice(0, 10) : null,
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
        eyebrow="Clause 6.1 — Risk treatment"
        icon={<AlertTriangle className="h-4 w-4" />}
        title="Risk Register"
        subtitle="Identify risks, score them (likelihood × impact) and decide treatment. Mitigated risks select the Annex A controls that treat them — which drives the Statement of Applicability (clause 6.1)."
        actions={
          <>
            <IsoAssetRiskButton />
            <a href="/api/iso/rtp" target="_blank" rel="noopener noreferrer">
              <Button size="sm" variant="secondary">
                <Download className="mr-1 h-4 w-4" /> Risk Treatment Plan
              </Button>
            </a>
            <Link href="/iso/traceability">
              <Button size="sm" variant="secondary">
                <Network className="mr-1 h-4 w-4" /> Risk ⇄ control traceability
              </Button>
            </Link>
          </>
        }
      />

      <StatRibbon
        className="mb-6"
        lead={
          <>
            <GaugeRing
              pct={(rollup.coveragePct ?? 0)}
              size={76}
              thickness={0.13}
              arc={arcFor((rollup.coveragePct ?? 0))}
            >
              <span className="text-base font-bold tabular-nums">
                {(rollup.coveragePct ?? 0)}%
              </span>
            </GaugeRing>
            <div>
              <p className="text-sm font-semibold">Treatment coverage</p>
              <p className="text-muted-foreground text-xs">
                mitigated risks with controls
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {rollup.untreated > 0 && (
                  <StatusChip tone="risk">
                    {rollup.untreated} mitigate-risk
                    {rollup.untreated === 1 ? "" : "s"} without controls
                  </StatusChip>
                )}
                {acceptance.needsAcceptance > 0 && (
                  <StatusChip tone="risk">
                    {acceptance.needsAcceptance} residual risk
                    {acceptance.needsAcceptance === 1 ? "" : "s"} to accept
                  </StatusChip>
                )}
                {rollup.byBand.critical > 0 && (
                  <StatusChip tone="bad">
                    {rollup.byBand.critical} critical
                  </StatusChip>
                )}
              </div>
            </div>
          </>
        }
        cells={[
          { label: "Risks", value: rollup.total },
          { label: "Open", value: rollup.open },
          {
            label: "Residual accepted",
            value: `${acceptance.accepted}/${acceptance.active}`,
          },
        ]}
      />

      <IsoRiskHeatMap map={heat} />

      <IsoRiskBurndown series={burndown} />

      <IsoRiskExplorer risks={risks} />
    </div>
  );
}
