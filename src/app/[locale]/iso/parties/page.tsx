import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { Section, Button, StatusChip, PageHeader } from "@/components/ui";
import { GaugeRing, StatRibbon } from "@/components/ui-kit";
import { Link } from "@/i18n/navigation";
import { ArrowLeft, Users } from "lucide-react";
import { partiesRollup } from "@/lib/iso/parties";
import { IsoPartiesConsole } from "./IsoPartiesConsole";

export const dynamic = "force-dynamic";

const arcFor = (p: number) =>
  p >= 80 ? "var(--success)" : p >= 50 ? "var(--warning)" : "var(--danger)";

export default async function IsoPartiesPage() {
  const { orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return (
      <Section>
        <h1 className="text-3xl font-extrabold tracking-tight">
          Interested Parties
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

  const rows = await prisma.isoInterestedParty.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      category: true,
      needs: true,
      howAddressed: true,
      ownerRole: true,
      influence: true,
      status: true,
      nextReviewDate: true,
      lastReviewedAt: true,
    },
  });
  const rollup = partiesRollup(rows);
  // Serialise dates for the client island.
  const parties = rows.map((r) => ({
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
        eyebrow="Clause 4.2 — Interested parties"
        icon={<Users className="h-4 w-4" />}
        title="Interested Parties"
        subtitle="Determine the interested parties relevant to the ISMS, their information-security requirements, and which of those requirements the ISMS will address (clause 4.2). This is the context that shapes the ISMS scope (clause 4.3)."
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
                of active interested parties
              </p>
              <div className="mt-1.5">
                {!rollup.hasRegister ? (
                  <StatusChip tone="risk">No parties yet</StatusChip>
                ) : rollup.unaddressed > 0 ? (
                  <StatusChip tone="bad">
                    {rollup.unaddressed} without an approach
                  </StatusChip>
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
          { label: "Parties", value: rollup.total },
          { label: "Addressed", value: `${rollup.addressed}/${rollup.active}` },
          { label: "High influence", value: rollup.highInfluence },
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
        <IsoPartiesConsole parties={parties} />
      </div>
    </div>
  );
}
