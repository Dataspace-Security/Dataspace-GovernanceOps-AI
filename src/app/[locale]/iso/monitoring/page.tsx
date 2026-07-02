import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { Section, Button, StatusChip, PageHeader } from "@/components/ui";
import { GaugeRing, StatRibbon } from "@/components/ui-kit";
import { Link } from "@/i18n/navigation";
import { ArrowLeft, Activity } from "lucide-react";
import { monitoringRollup, measurementFreshness } from "@/lib/iso/monitoring";
import { IsoMonitoringConsole } from "./IsoMonitoringConsole";

export const dynamic = "force-dynamic";

const arcFor = (p: number) =>
  p >= 80 ? "var(--success)" : p >= 50 ? "var(--warning)" : "var(--danger)";

export default async function IsoMonitoringPage() {
  const { orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return (
      <Section>
        <h1 className="text-3xl font-extrabold tracking-tight">
          Monitoring &amp; Measurement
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

  const [rows, readings] = await Promise.all([
    prisma.isoMeasure.findMany({
      where: { orgId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        method: true,
        cadence: true,
        monitorRole: true,
        analysisCadence: true,
        analysisRole: true,
        target: true,
        lastResult: true,
        lastMeasuredAt: true,
        controlCodes: true,
        status: true,
      },
    }),
    // Reading history (clause 9.1 trend), oldest → newest so the sparkline reads
    // left-to-right. Capped per measure below to keep the table light.
    prisma.isoMeasurement.findMany({
      where: { orgId },
      orderBy: { measuredAt: "asc" },
      select: { measureId: true, value: true, measuredAt: true },
    }),
  ]);
  const historyByMeasure = new Map<
    string,
    { value: string; measuredAt: string }[]
  >();
  for (const r of readings) {
    const list = historyByMeasure.get(r.measureId) ?? [];
    list.push({
      value: r.value,
      measuredAt: r.measuredAt.toISOString().slice(0, 10),
    });
    historyByMeasure.set(r.measureId, list);
  }
  // Compute freshness once, server-side, against a single `now` so the per-row
  // badge and the rollup chip can never disagree at a cadence boundary.
  const now = new Date();
  const rollup = monitoringRollup(rows, now);
  const measures = rows.map((m) => ({
    ...m,
    freshness:
      m.status === "active"
        ? measurementFreshness(m.lastMeasuredAt, m.cadence, now)
        : null,
    lastMeasuredAt: m.lastMeasuredAt
      ? m.lastMeasuredAt.toISOString().slice(0, 10)
      : null,
    history: (historyByMeasure.get(m.id) ?? []).slice(-12),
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
        eyebrow="Clause 9.1 — Monitoring & measurement"
        icon={<Activity className="h-4 w-4" />}
        title="Monitoring & Measurement"
        subtitle="Determine what to monitor and measure to evaluate information security performance and ISMS effectiveness (clause 9.1): the method, how often it is measured and analysed, and who is responsible. Record each result — a result older than its cadence is flagged overdue."
      />

      <StatRibbon
        className="mb-4"
        lead={
          <>
            <GaugeRing
              pct={rollup.currentPct}
              size={76}
              thickness={0.13}
              arc={arcFor(rollup.currentPct)}
            >
              <span className="text-base font-bold tabular-nums">
                {rollup.currentPct}%
              </span>
            </GaugeRing>
            <div>
              <p className="text-sm font-semibold">Within cadence</p>
              <p className="text-muted-foreground text-xs">
                current results across active measures
              </p>
              <div className="mt-1.5">
                {!rollup.performed ? (
                  <StatusChip tone="risk">No results recorded yet</StatusChip>
                ) : rollup.overdue > 0 ? (
                  <StatusChip tone="bad">
                    {rollup.overdue} overdue measurement
                    {rollup.overdue === 1 ? "" : "s"}
                  </StatusChip>
                ) : (
                  <StatusChip tone="ok">Up to date</StatusChip>
                )}
              </div>
            </div>
          </>
        }
        cells={[
          { label: "Measures", value: rollup.total },
          { label: "Active", value: rollup.active },
          {
            label: "Method defined",
            value: `${rollup.withMethod}/${rollup.active}`,
          },
          { label: "Current results", value: `${rollup.currentPct}%` },
        ]}
      />

      <IsoMonitoringConsole measures={measures} />
    </div>
  );
}
