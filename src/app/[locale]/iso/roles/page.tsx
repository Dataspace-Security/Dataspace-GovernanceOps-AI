import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { Section, Button, StatusChip, PageHeader } from "@/components/ui";
import { GaugeRing, StatRibbon } from "@/components/ui-kit";
import { Link } from "@/i18n/navigation";
import { ArrowLeft, UsersRound } from "lucide-react";
import { rolesRollup } from "@/lib/iso/roles";
import { IsoRolesConsole } from "./IsoRolesConsole";

export const dynamic = "force-dynamic";

const arcFor = (p: number) =>
  p >= 80 ? "var(--success)" : p >= 50 ? "var(--warning)" : "var(--danger)";

export default async function IsoRolesPage() {
  const { orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return (
      <Section>
        <h1 className="text-3xl font-extrabold tracking-tight">
          Roles &amp; Responsibilities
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

  const rows = await prisma.isoRole.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      roleTitle: true,
      assignee: true,
      responsibilities: true,
      authority: true,
      area: true,
      ensuresConformance: true,
      reportsPerformance: true,
      status: true,
      nextReviewDate: true,
      lastReviewedAt: true,
    },
  });
  const rollup = rolesRollup(rows);
  // Serialise dates for the client island.
  const roles = rows.map((r) => ({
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
        eyebrow="Clause 5.3 — Roles, responsibilities & authorities"
        icon={<UsersRound className="h-4 w-4" />}
        title="Roles & Responsibilities"
        subtitle="Assign and communicate the responsibilities and authorities for the roles relevant to the ISMS (clause 5.3). Two assignments are mandatory: a role accountable for ISMS conformance, and a role that reports ISMS performance to top management. Assigned roles flow into the ISMS Manual."
      />

      <StatRibbon
        className="mb-4"
        lead={
          <>
            <GaugeRing
              pct={rollup.assignedPct}
              size={76}
              thickness={0.13}
              arc={arcFor(rollup.assignedPct)}
            >
              <span className="text-base font-bold tabular-nums">
                {rollup.assignedPct}%
              </span>
            </GaugeRing>
            <div>
              <p className="text-sm font-semibold">Roles assigned</p>
              <p className="text-muted-foreground text-xs">
                of active ISMS roles
              </p>
              <div className="mt-1.5">
                {!rollup.hasRegister ? (
                  <StatusChip tone="risk">No roles yet</StatusChip>
                ) : !rollup.mandatoryCovered ? (
                  <StatusChip tone="bad">
                    {!rollup.conformanceAssigned && !rollup.performanceAssigned
                      ? "5.3 a) & b) unassigned"
                      : !rollup.conformanceAssigned
                        ? "5.3 a) conformance unassigned"
                        : "5.3 b) performance unassigned"}
                  </StatusChip>
                ) : rollup.unassigned > 0 ? (
                  <StatusChip tone="risk">
                    {rollup.unassigned} vacant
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
          { label: "Roles", value: rollup.total },
          { label: "Assigned", value: `${rollup.assigned}/${rollup.active}` },
          {
            label: "Mandatory 5.3",
            value: (
              <span className={rollup.mandatoryCovered ? "" : "text-danger"}>
                {(rollup.conformanceAssigned ? 1 : 0) +
                  (rollup.performanceAssigned ? 1 : 0)}
                /2
              </span>
            ),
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
        <IsoRolesConsole roles={roles} />
      </div>
    </div>
  );
}
