import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { Section, Card, Button, StatusChip, PageHeader } from "@/components/ui";
import { GaugeRing, StatRibbon } from "@/components/ui-kit";
import { Link } from "@/i18n/navigation";
import { ArrowLeft, ShieldAlert, FileWarning, Network } from "lucide-react";
import { getIsoTraceability } from "@/lib/iso/queries";
import { ISO_THEME } from "@/lib/iso/catalog";
import type { IsoTheme } from "@/lib/iso/catalog";

export const dynamic = "force-dynamic";

const arcFor = (p: number) =>
  p >= 80 ? "var(--success)" : p >= 50 ? "var(--warning)" : "var(--danger)";

const BAND_TONE: Record<string, "ok" | "risk" | "bad"> = {
  low: "ok",
  medium: "risk",
  high: "bad",
  critical: "bad",
};

export default async function IsoTraceabilityPage() {
  const { orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return (
      <Section>
        <h1 className="text-3xl font-extrabold tracking-tight">
          Risk &amp; Control Traceability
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

  const t = await getIsoTraceability(orgId);
  const k = t.kpis;

  // Group the control gaps by Annex A theme for a scannable list.
  const gapByTheme = new Map<IsoTheme, typeof t.controlsWithoutRisk>();
  for (const c of t.controlsWithoutRisk) {
    const list = gapByTheme.get(c.theme) ?? [];
    list.push(c);
    gapByTheme.set(c.theme, list);
  }

  return (
    <div className="mx-auto w-full max-w-[84rem] px-4 py-7 sm:px-6">
      <Link
        href="/iso"
        className="text-muted-foreground hover:text-foreground mb-3 inline-flex items-center gap-1.5 text-sm font-medium"
      >
        <ArrowLeft className="h-4 w-4" /> ISO workspace
      </Link>

      <PageHeader
        eyebrow="Clause 6.1.3 — Risk treatment"
        icon={<Network className="h-4 w-4" />}
        title="Risk & Control Traceability"
        subtitle="ISO expects the SoA's included controls to be justified by risk, and every risk you treat by modification to map to a control. These are the two gaps an auditor will look for."
      />

      <StatRibbon
        className="mb-4"
        lead={
          <>
            <GaugeRing
              pct={k.controlRiskCoveragePct}
              size={76}
              thickness={0.13}
              arc={arcFor(k.controlRiskCoveragePct)}
            >
              <span className="text-base font-bold tabular-nums">
                {k.controlRiskCoveragePct}%
              </span>
            </GaugeRing>
            <div>
              <p className="text-sm font-semibold">Controls risk-justified</p>
              <p className="text-muted-foreground text-xs">
                applicable controls traced to a risk
              </p>
              <div className="mt-1.5">
                {k.untreatedRisks > 0 ? (
                  <StatusChip tone="risk">
                    {k.untreatedRisks} untreated risk
                    {k.untreatedRisks === 1 ? "" : "s"}
                  </StatusChip>
                ) : k.openMitigateRisks > 0 ? (
                  <StatusChip tone="ok">
                    All mitigate-risks have controls
                  </StatusChip>
                ) : (
                  <StatusChip tone="idle">No open mitigate-risks</StatusChip>
                )}
              </div>
            </div>
          </>
        }
        cells={[
          {
            label: "Controls risk-justified",
            value: `${k.controlsWithRisk}/${k.applicableControls}`,
            delta: (
              <span className="text-muted-foreground text-xs">
                {k.controlRiskCoveragePct}%
              </span>
            ),
          },
          {
            label: "Risk treatment coverage",
            value: `${k.riskTreatmentCoveragePct}%`,
            delta: (
              <span className="text-muted-foreground text-xs">
                {k.mitigateRisksWithControls}/{k.openMitigateRisks}
              </span>
            ),
          },
          { label: "Untreated risks", value: k.untreatedRisks },
        ]}
      />

      {/* ── Open risks with no control mapped ── */}
      <h2 className="mt-8 flex items-center gap-2 text-lg font-bold">
        <ShieldAlert className="text-warning h-5 w-5" /> Open risks with no
        control{" "}
        <span className="text-muted-foreground text-sm font-normal">
          ({t.untreatedRisks.length})
        </span>
      </h2>
      <p className="text-muted-foreground mt-1 text-sm">
        Open mitigate-risks that don&apos;t yet select an Annex A control to
        treat them.
      </p>
      {t.untreatedRisks.length === 0 ? (
        <Card className="text-muted-foreground mt-3 text-sm">
          No untreated mitigate-risks. Every risk being modified maps to at
          least one control.
        </Card>
      ) : (
        <div className="mt-3 flex flex-col gap-2">
          {t.untreatedRisks.map((r) => (
            <Link
              key={r.id}
              href="/iso/risks"
              className="rounded-card border-border bg-card hover:bg-surface-muted flex flex-wrap items-center gap-3 border p-3"
            >
              <StatusChip tone={BAND_TONE[r.band]}>
                {r.band} · {r.score}
              </StatusChip>
              <span className="min-w-0 flex-1 text-sm font-medium">
                {r.title}
              </span>
              <span className="text-muted-foreground text-xs capitalize">
                {r.treatment} · {r.status}
              </span>
            </Link>
          ))}
        </div>
      )}

      {/* ── Applicable controls with no linked risk ── */}
      <h2 className="mt-8 flex items-center gap-2 text-lg font-bold">
        <FileWarning className="text-warning h-5 w-5" /> Applicable controls
        with no linked risk{" "}
        <span className="text-muted-foreground text-sm font-normal">
          ({t.controlsWithoutRisk.length})
        </span>
      </h2>
      <p className="text-muted-foreground mt-1 text-sm">
        Included controls whose inclusion isn&apos;t (yet) traced to a risk. Map
        a risk to them in the register, or record a non-risk justification in
        the SoA.
      </p>
      {t.controlsWithoutRisk.length === 0 ? (
        <Card className="text-muted-foreground mt-3 text-sm">
          Every applicable control is linked to at least one risk.
        </Card>
      ) : (
        <div className="mt-3 flex flex-col gap-3">
          {Array.from(gapByTheme.entries()).map(([theme, controls]) => (
            <details
              key={theme}
              className="rounded-card border-border bg-card border p-3"
            >
              <summary className="cursor-pointer text-sm font-semibold">
                {ISO_THEME[theme].label}{" "}
                <span className="text-muted-foreground font-normal">
                  ({controls.length})
                </span>
              </summary>
              <div className="mt-2 flex flex-wrap gap-2">
                {controls.map((c) => (
                  <Link
                    key={c.code}
                    href={`/iso/soa/${c.code}`}
                    title={c.title}
                    className="border-border bg-surface-muted hover:bg-card rounded-card inline-flex items-center gap-1.5 border px-2.5 py-1.5 text-xs"
                  >
                    <span className="font-mono font-semibold">{c.code}</span>
                    <span className="text-muted-foreground max-w-[14rem] truncate">
                      {c.title}
                    </span>
                  </Link>
                ))}
              </div>
            </details>
          ))}
        </div>
      )}
    </div>
  );
}
