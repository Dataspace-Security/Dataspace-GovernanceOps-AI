import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { Section, Button } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { ArrowLeft, History } from "lucide-react";
import { ISO_27001_ANNEX_A, ISO_THEME } from "@/lib/iso/catalog";
import { soaSummary, evidenceCoverage } from "@/lib/iso/soa";
import { freshnessRollup } from "@/lib/iso/control-file";
import { buildCapaLog } from "@/lib/iso/capa";
import { IsoControlsHub } from "./IsoControlsHub";

export const dynamic = "force-dynamic";

export default async function IsoSoaPage() {
  const { orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return (
      <Section>
        <h1 className="text-3xl font-extrabold tracking-tight">
          Statement of Applicability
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

  const [rows, evidenceRows, internal, external] = await Promise.all([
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
    prisma.isoControlEvidence.findMany({
      where: { orgId },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        controlCode: true,
        label: true,
        url: true,
        note: true,
        source: true,
        validUntil: true,
        createdAt: true,
      },
    }),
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
  const freshness = freshnessRollup(evidenceRows, new Date());
  const summary = soaSummary(rows);
  const byCode = new Map(rows.map((r) => [r.controlCode, r]));
  const evidenceByCode = new Map<string, typeof evidenceRows>();
  for (const ev of evidenceRows) {
    const list = evidenceByCode.get(ev.controlCode) ?? [];
    list.push(ev);
    evidenceByCode.set(ev.controlCode, list);
  }

  const controls = ISO_27001_ANNEX_A.map((c) => {
    const e = byCode.get(c.code);
    return {
      code: c.code,
      theme: c.theme,
      themeLabel: ISO_THEME[c.theme].label,
      title: c.title,
      intent: c.intent,
      applicable: e ? e.applicable : true,
      justification: e?.justification ?? "",
      status: e?.status ?? "planned",
      owner: e?.owner ?? "",
      evidence: (evidenceByCode.get(c.code) ?? []).map((ev) => ({
        id: ev.id,
        label: ev.label,
        url: ev.url,
        note: ev.note,
        source: ev.source,
      })),
    };
  });
  const missingCount = controls.filter(
    (c) => c.applicable && !c.justification.trim(),
  ).length;
  const coverage = evidenceCoverage(
    controls.filter((c) => c.applicable).map((c) => c.code),
    new Set(evidenceRows.map((e) => e.controlCode)),
  );

  const findings = buildCapaLog(internal, external, new Date());
  const evidence = evidenceRows.map((ev) => ({
    id: ev.id,
    controlCode: ev.controlCode,
    label: ev.label,
    url: ev.url,
    source: ev.source,
    validUntil: ev.validUntil ? ev.validUntil.toISOString().slice(0, 10) : null,
    createdAt: ev.createdAt.toISOString(),
  }));

  return (
    <div className="mx-auto w-full max-w-[84rem] px-4 py-7 sm:px-6">
      <div className="mb-3 flex items-center justify-between gap-3">
        <Link
          href="/iso"
          className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-sm font-medium"
        >
          <ArrowLeft className="h-4 w-4" /> ISO workspace
        </Link>
        <Link
          href="/iso/soa/snapshots"
          className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-sm font-medium"
        >
          <History className="h-4 w-4" /> Snapshots
        </Link>
      </div>

      <IsoControlsHub
        controls={controls}
        summary={{
          completenessPct: summary.completenessPct,
          applicable: summary.applicable,
          implementedPct: summary.implementedPct,
          excluded: summary.excluded,
        }}
        coverage={{
          withEvidence: coverage.withEvidence,
          applicable: coverage.applicable,
        }}
        staleEvidence={freshness.stale}
        unjustifiedExclusions={summary.unjustifiedExclusions}
        missingCount={missingCount}
        evidence={evidence}
        findings={findings}
      />
    </div>
  );
}
