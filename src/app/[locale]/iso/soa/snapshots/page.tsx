import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { Section, Button, StatusChip, PageHeader } from "@/components/ui";
import { GaugeRing, StatRibbon } from "@/components/ui-kit";
import { Link } from "@/i18n/navigation";
import { ArrowLeft, History } from "lucide-react";
import { soaSummary } from "@/lib/iso/soa";
import {
  soaSummaryDelta,
  diffSoaEntries,
  type SoaSnapshotEntry,
  type SoaSnapshotSummary,
} from "@/lib/iso/soa-snapshot";
import { IsoSoaSnapshotsConsole } from "./IsoSoaSnapshotsConsole";

export const dynamic = "force-dynamic";

const arcFor = (p: number) =>
  p >= 80 ? "var(--success)" : p >= 50 ? "var(--warning)" : "var(--danger)";

export default async function IsoSoaSnapshotsPage() {
  const { orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return (
      <Section>
        <h1 className="text-3xl font-extrabold tracking-tight">
          SoA Snapshots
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

  const [rows, snaps] = await Promise.all([
    prisma.isoSoaEntry.findMany({
      where: { orgId },
      select: {
        controlCode: true,
        applicable: true,
        justification: true,
        status: true,
        owner: true,
      },
    }),
    prisma.isoSoaSnapshot.findMany({
      where: { orgId },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const cur = soaSummary(rows);
  const currentSummary: SoaSnapshotSummary = {
    applicable: cur.applicable,
    implemented: cur.implemented,
    justified: cur.justified,
    completenessPct: cur.completenessPct,
    implementedPct: cur.implementedPct,
  };
  const currentEntries: SoaSnapshotEntry[] = rows.map((r) => ({
    controlCode: r.controlCode,
    applicable: r.applicable,
    status: r.status,
    justification: r.justification ?? "",
    owner: r.owner ?? "",
  }));

  // Build view-models with the delta + change count vs the current SoA.
  const snapshots = snaps.map((s) => {
    const summary = s.summary as unknown as SoaSnapshotSummary;
    const entries = (s.entries as unknown as SoaSnapshotEntry[]) ?? [];
    const delta = soaSummaryDelta(summary, currentSummary);
    const diff = diffSoaEntries(entries, currentEntries);
    return {
      id: s.id,
      label: s.label,
      capturedAt: s.createdAt.toISOString().slice(0, 10),
      capturedBy: s.capturedByName,
      note: s.note,
      summary,
      delta,
      changes: diff.changes.length,
      identical: diff.identical,
    };
  });

  return (
    <div className="mx-auto w-full max-w-[84rem] px-4 py-7 sm:px-6">
      <Link
        href="/iso/soa"
        className="text-muted-foreground hover:text-foreground mb-3 inline-flex items-center gap-1.5 text-sm font-medium"
      >
        <ArrowLeft className="h-4 w-4" /> Statement of Applicability
      </Link>

      <PageHeader
        eyebrow="Clause 7.5 — Controlled document"
        icon={<History className="h-4 w-4" />}
        title="SoA Version Snapshots"
        subtitle="The Statement of Applicability is a controlled document. Capture point-in-time versions — before an audit or a major change — so you have an auditable history and can see exactly what changed since."
      />

      <StatRibbon
        className="mb-6"
        lead={
          <>
            <GaugeRing
              pct={cur.completenessPct}
              size={76}
              thickness={0.13}
              arc={arcFor(cur.completenessPct)}
            >
              <span className="text-base font-bold tabular-nums">
                {cur.completenessPct}%
              </span>
            </GaugeRing>
            <div>
              <p className="text-sm font-semibold">Current SoA completeness</p>
              <p className="text-muted-foreground text-xs">
                {cur.justified}/{cur.applicable} applicable controls justified
              </p>
              <div className="mt-1.5">
                {snapshots.length === 0 ? (
                  <StatusChip tone="risk">No snapshots yet</StatusChip>
                ) : (
                  <StatusChip tone="ok">
                    {snapshots.length} version
                    {snapshots.length === 1 ? "" : "s"} captured
                  </StatusChip>
                )}
              </div>
            </div>
          </>
        }
        cells={[
          { label: "Applicable", value: cur.applicable },
          {
            label: "Implemented",
            value: `${cur.implemented} (${cur.implementedPct}%)`,
          },
          { label: "Snapshots", value: snapshots.length },
        ]}
      />

      <IsoSoaSnapshotsConsole snapshots={snapshots} />
    </div>
  );
}
