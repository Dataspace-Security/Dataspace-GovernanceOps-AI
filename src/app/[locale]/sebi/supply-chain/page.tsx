import { Link } from "@/i18n/navigation";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { Section, Button, KPICard, PageHeader } from "@/components/ui";
import { Boxes } from "lucide-react";
import { getSebiCategory } from "@/lib/sebi/assessment";
import {
  summarizeSupplyChain,
  socEfficacyCadence,
  type SupplyChainKind,
} from "@/lib/sebi/supply-chain";
import {
  SupplyChainRegister,
  type SupplyChainRow,
} from "./SupplyChainRegister";

export const dynamic = "force-dynamic";

const CADENCE_LABEL: Record<string, string> = {
  half_yearly: "half-yearly",
  annual: "yearly",
};

export default async function SebiSupplyChainPage() {
  const { orgId } = await requireOrg();

  if (!(await hasFrameworkEntitlement(orgId, "sebi_cscrf"))) {
    return (
      <Section>
        <PageHeader
          eyebrow="Supply chain"
          icon={<Boxes className="h-3.5 w-3.5" />}
          title="SEBI Supply-chain & SBOM"
          subtitle="Add SEBI CSCRF to your plan to manage supply-chain risk and SBOM coverage."
        />
        <Link href="/frameworks" className="mt-4 inline-block">
          <Button>Go to Framework Catalog</Button>
        </Link>
      </Section>
    );
  }

  const entries = await prisma.sebiSupplyChainEntry.findMany({
    where: { orgId },
    orderBy: [{ critical: "desc" }, { createdAt: "desc" }],
  });
  const category = await getSebiCategory(orgId).catch(() => null);
  const socCadence = category ? socEfficacyCadence(category) : null;

  const rows: SupplyChainRow[] = entries.map((e) => ({
    id: e.id,
    name: e.name,
    kind: e.kind as SupplyChainKind,
    critical: e.critical,
    sbomObtained: e.sbomObtained,
    sbomRef: e.sbomRef,
    concentrationRisk: e.concentrationRisk,
    lastReviewedAt: e.lastReviewedAt ? e.lastReviewedAt.toISOString() : null,
    notes: e.notes,
  }));

  const summary = summarizeSupplyChain(
    entries.map((e) => ({
      critical: e.critical,
      sbomObtained: e.sbomObtained,
      concentrationRisk: e.concentrationRisk,
    })),
  );

  return (
    <Section>
      <PageHeader
        eyebrow="Supply chain"
        icon={<Boxes className="h-3.5 w-3.5" />}
        title="SEBI Supply-chain & SBOM"
        subtitle="Third-party service providers and software products under the Cybersecurity Supply Chain Risk Management standard (GV.SC). An SBOM is mandatory for core/critical procurements (GV.SC.S5); concentration risk on outsourced agencies is tracked here."
        actions={
          <Link href="/sebi">
            <Button variant="secondary">Back to workspace</Button>
          </Link>
        }
      />
      {socCadence && (
        <p className="text-muted-foreground mt-2 text-sm">
          SOC functional efficacy (Annexure-N) is measured{" "}
          <span className="text-foreground font-semibold">
            {CADENCE_LABEL[socCadence]}
          </span>{" "}
          for your RE category — file each review via the Submission Tracker.
        </p>
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KPICard label="Suppliers / products" value={summary.total} />
        <KPICard label="Critical" value={summary.critical} />
        <KPICard
          label="SBOM coverage (critical)"
          value={`${summary.sbomCoveragePct}%`}
          variant={summary.sbomCoveragePct < 100 ? "warning" : "success"}
        />
        <KPICard
          label="Concentration risk"
          value={summary.concentrationRisk}
          variant={summary.concentrationRisk > 0 ? "danger" : "default"}
        />
      </div>

      <SupplyChainRegister rows={rows} />
    </Section>
  );
}
