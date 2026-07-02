import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { Section, Button, StatusChip, PageHeader } from "@/components/ui";
import { GaugeRing, StatRibbon } from "@/components/ui-kit";
import { Link } from "@/i18n/navigation";
import { ArrowLeft, Scale } from "lucide-react";
import { legalRollup } from "@/lib/iso/legal";
import { IsoLegalConsole } from "./IsoLegalConsole";

export const dynamic = "force-dynamic";

const arcFor = (p: number) =>
  p >= 80 ? "var(--success)" : p >= 50 ? "var(--warning)" : "var(--danger)";

export default async function IsoLegalPage() {
  const { orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return (
      <Section>
        <h1 className="text-3xl font-extrabold tracking-tight">
          Legal & Regulatory Requirements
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

  const rows = await prisma.isoLegalRequirement.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      title: true,
      requirementType: true,
      jurisdiction: true,
      reference: true,
      obligationSummary: true,
      howAddressed: true,
      ownerRole: true,
      status: true,
      controlCodes: true,
      nextReviewDate: true,
      lastReviewedAt: true,
    },
  });
  const rollup = legalRollup(rows);
  // Serialise dates for the client island.
  const requirements = rows.map((r) => ({
    ...r,
    nextReviewDate: r.nextReviewDate
      ? r.nextReviewDate.toISOString().slice(0, 10)
      : null,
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
        eyebrow="Annex A 5.31 — Legal, statutory, regulatory & contractual"
        icon={<Scale className="h-4 w-4" />}
        title="Legal & Regulatory Requirements"
        subtitle="Identify, document and keep up to date the legal, statutory, regulatory and contractual requirements relevant to information security and the organisation's approach to meet them (Annex A 5.31). Map each to the Annex A controls that satisfy it."
      />

      <StatRibbon
        className="mb-4"
        lead={
          <>
            <GaugeRing
              pct={rollup.addressedPct}
              size={76}
              thickness={0.13}
              arc={arcFor(rollup.addressedPct)}
            >
              <span className="text-base font-bold tabular-nums">
                {rollup.addressedPct}%
              </span>
            </GaugeRing>
            <div>
              <p className="text-sm font-semibold">Requirements addressed</p>
              <p className="text-muted-foreground text-xs">
                approach to meet in place
              </p>
              <div className="mt-1.5">
                {rollup.gaps > 0 ? (
                  <StatusChip tone="bad">
                    {rollup.gaps} requirement{rollup.gaps === 1 ? "" : "s"} not
                    met
                  </StatusChip>
                ) : !rollup.hasRegister ? (
                  <StatusChip tone="risk">No requirements yet</StatusChip>
                ) : rollup.overdueReviews > 0 ? (
                  <StatusChip tone="bad">
                    {rollup.overdueReviews} review
                    {rollup.overdueReviews === 1 ? "" : "s"} overdue
                  </StatusChip>
                ) : (
                  <StatusChip tone="ok">Up to date</StatusChip>
                )}
              </div>
            </div>
          </>
        }
        cells={[
          { label: "Requirements", value: rollup.total },
          { label: "Addressed", value: `${rollup.addressed}/${rollup.total}` },
          { label: "With approach", value: rollup.withApproach },
          {
            label: "Reviews overdue",
            value: rollup.overdueReviews,
            delta:
              rollup.overdueReviews > 0 ? (
                <span className="text-danger text-xs font-semibold">
                  action
                </span>
              ) : undefined,
          },
        ]}
      />

      <div className="mt-6">
        <IsoLegalConsole requirements={requirements} />
      </div>
    </div>
  );
}
