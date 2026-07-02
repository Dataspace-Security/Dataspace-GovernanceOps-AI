import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { Section, Button, StatusChip, PageHeader } from "@/components/ui";
import { GaugeRing, StatRibbon } from "@/components/ui-kit";
import { Link } from "@/i18n/navigation";
import { ArrowLeft, GraduationCap } from "lucide-react";
import { competenceRollup } from "@/lib/iso/competence";
import { IsoCompetenceConsole } from "./IsoCompetenceConsole";

export const dynamic = "force-dynamic";

const arcFor = (p: number) =>
  p >= 80 ? "var(--success)" : p >= 50 ? "var(--warning)" : "var(--danger)";

export default async function IsoCompetencePage() {
  const { orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return (
      <Section>
        <h1 className="text-3xl font-extrabold tracking-tight">
          Competence Register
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

  const rows = await prisma.isoCompetence.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      roleTitle: true,
      personName: true,
      requiredCompetence: true,
      evidenceType: true,
      evidenceRef: true,
      status: true,
      acquiredAt: true,
      nextReviewDate: true,
      controlCodes: true,
      lastReviewedAt: true,
    },
  });
  const rollup = competenceRollup(rows);
  // Serialise dates for the client island.
  const competences = rows.map((r) => ({
    ...r,
    acquiredAt: r.acquiredAt ? r.acquiredAt.toISOString().slice(0, 10) : null,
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
        eyebrow="Clause 7.2 — Competence"
        icon={<GraduationCap className="h-4 w-4" />}
        title="Competence Register"
        subtitle="Determine the competence necessary for the people whose work affects information-security performance, act to acquire it, and retain documented evidence that it has been achieved (clause 7.2). The evidence held here is the clause-7.5 documented information for 7.2."
      />

      <StatRibbon
        className="mb-4"
        lead={
          <>
            <GaugeRing
              pct={rollup.metPct}
              size={76}
              thickness={0.13}
              arc={arcFor(rollup.metPct)}
            >
              <span className="text-base font-bold tabular-nums">
                {rollup.metPct}%
              </span>
            </GaugeRing>
            <div>
              <p className="text-sm font-semibold">Competence met</p>
              <p className="text-muted-foreground text-xs">
                requirements demonstrated
              </p>
              <div className="mt-1.5">
                {rollup.gaps > 0 ? (
                  <StatusChip tone="bad">
                    {rollup.gaps} competence gap{rollup.gaps === 1 ? "" : "s"}
                  </StatusChip>
                ) : rollup.defined && !rollup.hasEvidence ? (
                  <StatusChip tone="risk">No evidence retained</StatusChip>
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
          { label: "Roles", value: rollup.total },
          { label: "Met", value: `${rollup.met}/${rollup.total}` },
          { label: "With evidence", value: rollup.withEvidence },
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
        <IsoCompetenceConsole competences={competences} />
      </div>
    </div>
  );
}
