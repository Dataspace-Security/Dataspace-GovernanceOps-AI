import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { Section, Button, StatusChip, PageHeader } from "@/components/ui";
import { GaugeRing, StatRibbon } from "@/components/ui-kit";
import { Link } from "@/i18n/navigation";
import { ArrowLeft, Compass } from "lucide-react";
import { contextRollup } from "@/lib/iso/context";
import { IsoContextConsole } from "./IsoContextConsole";

export const dynamic = "force-dynamic";

const arcFor = (p: number) =>
  p >= 80 ? "var(--success)" : p >= 50 ? "var(--warning)" : "var(--danger)";

export default async function IsoContextPage() {
  const { orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return (
      <Section>
        <h1 className="text-3xl font-extrabold tracking-tight">
          Context &amp; Issues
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

  const rows = await prisma.isoContextIssue.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      title: true,
      context: true,
      category: true,
      description: true,
      implication: true,
      nature: true,
      status: true,
      ownerRole: true,
      nextReviewDate: true,
      lastReviewedAt: true,
    },
  });
  const rollup = contextRollup(rows);
  // Serialise dates for the client island.
  const issues = rows.map((r) => ({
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
        eyebrow="Clause 4.1 — Context of the organisation"
        icon={<Compass className="h-4 w-4" />}
        title="Context & Issues"
        subtitle="Determine the internal and external issues relevant to the ISMS and that affect its ability to achieve its intended outcomes (clause 4.1). Record each issue's implication, review them periodically, and they flow into the ISMS Manual and management review."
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
              <p className="text-sm font-semibold">Implications documented</p>
              <p className="text-muted-foreground text-xs">of live issues</p>
              <div className="mt-1.5">
                {!rollup.hasRegister ? (
                  <StatusChip tone="risk">No issues yet</StatusChip>
                ) : !rollup.balanced ? (
                  <StatusChip tone="risk">
                    {rollup.internal === 0
                      ? "No internal issues"
                      : "No external issues"}
                  </StatusChip>
                ) : rollup.unaddressed > 0 ? (
                  <StatusChip tone="bad">
                    {rollup.unaddressed} without an implication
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
          { label: "Issues", value: rollup.total },
          {
            label: "Internal / external",
            value: `${rollup.internal}/${rollup.external}`,
          },
          {
            label: "Threats / opps",
            value: `${rollup.threats}/${rollup.opportunities}`,
          },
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
        <IsoContextConsole issues={issues} />
      </div>
    </div>
  );
}
