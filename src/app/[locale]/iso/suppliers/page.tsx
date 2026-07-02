import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { Section, Button, StatusChip, PageHeader } from "@/components/ui";
import { GaugeRing, StatRibbon } from "@/components/ui-kit";
import { Link } from "@/i18n/navigation";
import { ArrowLeft, Truck } from "lucide-react";
import { suppliersRollup } from "@/lib/iso/suppliers";
import { IsoSupplierConsole } from "./IsoSupplierConsole";

export const dynamic = "force-dynamic";

const arcFor = (p: number) =>
  p >= 80 ? "var(--success)" : p >= 50 ? "var(--warning)" : "var(--danger)";

export default async function IsoSuppliersPage() {
  const { orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return (
      <Section>
        <h1 className="text-3xl font-extrabold tracking-tight">
          Supplier security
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

  const rows = await prisma.isoSupplier.findMany({
    where: { orgId },
    orderBy: [{ createdAt: "desc" }],
    select: {
      id: true,
      name: true,
      service: true,
      tier: true,
      dataAccess: true,
      ownerRole: true,
      agreementInPlace: true,
      lastReviewedAt: true,
      reviewCadence: true,
      controlCodes: true,
      status: true,
      notes: true,
    },
  });
  const rollup = suppliersRollup(rows, new Date());

  return (
    <div className="mx-auto w-full max-w-[84rem] px-4 py-7 sm:px-6">
      <Link
        href="/iso"
        className="text-muted-foreground hover:text-foreground mb-3 inline-flex items-center gap-1.5 text-sm font-medium"
      >
        <ArrowLeft className="h-4 w-4" /> ISO workspace
      </Link>

      <PageHeader
        eyebrow="Annex A 5.19–5.23 — Supplier security"
        icon={<Truck className="h-4 w-4" />}
        title="Supplier security register"
        subtitle="Record your suppliers and the ICT supply chain (Annex A 5.19, 5.21), confirm security is addressed in each agreement (5.20), and monitor & review supplier services on a cadence (5.22). Cloud services are covered under 5.23."
      />

      <StatRibbon
        className="mb-4"
        lead={
          <>
            <GaugeRing
              pct={rollup.agreementPct}
              size={76}
              thickness={0.13}
              arc={arcFor(rollup.agreementPct)}
            >
              <span className="text-base font-bold tabular-nums">
                {rollup.agreementPct}%
              </span>
            </GaugeRing>
            <div>
              <p className="text-sm font-semibold">Agreements in place</p>
              <p className="text-muted-foreground text-xs">
                security addressed (5.20)
              </p>
              <div className="mt-1.5">
                {!rollup.hasRegister ? (
                  <StatusChip tone="risk">No suppliers recorded</StatusChip>
                ) : rollup.withoutAgreement > 0 ? (
                  <StatusChip tone="bad">
                    {rollup.withoutAgreement} without an agreement
                  </StatusChip>
                ) : (
                  <StatusChip tone="ok">Every supplier covered</StatusChip>
                )}
              </div>
            </div>
          </>
        }
        cells={[
          { label: "Suppliers", value: rollup.active },
          { label: "Critical", value: rollup.critical },
          { label: "Sensitive data", value: rollup.sensitive },
          {
            label: "Reviews overdue",
            value: (
              <span className={rollup.overdueReviews > 0 ? "text-danger" : ""}>
                {rollup.overdueReviews}
              </span>
            ),
          },
        ]}
      />

      <div className="mt-6">
        <IsoSupplierConsole suppliers={rows} />
      </div>
    </div>
  );
}
