import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { Section, Button, StatusChip, PageHeader } from "@/components/ui";
import { GaugeRing, StatRibbon } from "@/components/ui-kit";
import { Link } from "@/i18n/navigation";
import { ArrowLeft, KeyRound } from "lucide-react";
import {
  accessReviewRollup,
  accessReviewOverdue,
} from "@/lib/iso/access-review";
import { IsoAccessReviewConsole } from "./IsoAccessReviewConsole";

export const dynamic = "force-dynamic";

const arcFor = (p: number) =>
  p >= 80 ? "var(--success)" : p >= 50 ? "var(--warning)" : "var(--danger)";

export default async function IsoAccessReviewsPage() {
  const { orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return (
      <Section>
        <h1 className="text-3xl font-extrabold tracking-tight">
          Access Reviews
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

  const now = new Date();
  const rows = await prisma.isoAccessReview.findMany({
    where: { orgId },
    orderBy: [{ createdAt: "desc" }],
    select: {
      id: true,
      name: true,
      scope: true,
      reviewerRole: true,
      cadence: true,
      status: true,
      dueDate: true,
      completedAt: true,
      entriesReviewed: true,
      accessRevoked: true,
      controlCodes: true,
      notes: true,
    },
  });
  const rollup = accessReviewRollup(rows, now);
  const campaigns = rows.map((r) => ({
    ...r,
    dueDate: r.dueDate ? r.dueDate.toISOString().slice(0, 10) : null,
    completedAt: r.completedAt
      ? r.completedAt.toISOString().slice(0, 10)
      : null,
    overdue: accessReviewOverdue(r.dueDate, r.status, now),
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
        eyebrow="Annex A 5.18 — Access rights"
        icon={<KeyRound className="h-4 w-4" />}
        title="Access Reviews"
        subtitle="Run periodic access-recertification campaigns over your systems and groups (A.5.18). Review who has access, revoke what's no longer needed, and keep each campaign on schedule — overdue campaigns surface on the ISMS calendar."
      />

      <StatRibbon
        className="mb-4"
        lead={
          <>
            <GaugeRing
              pct={rollup.completedPct}
              size={76}
              thickness={0.13}
              arc={arcFor(rollup.completedPct)}
            >
              <span className="text-base font-bold tabular-nums">
                {rollup.completedPct}%
              </span>
            </GaugeRing>
            <div>
              <p className="text-sm font-semibold">Completed</p>
              <p className="text-muted-foreground text-xs">
                of campaigns this cycle
              </p>
              <div className="mt-1.5">
                {!rollup.hasRegister ? (
                  <StatusChip tone="risk">No campaigns yet</StatusChip>
                ) : rollup.overdue > 0 ? (
                  <StatusChip tone="bad">{rollup.overdue} overdue</StatusChip>
                ) : rollup.open > 0 ? (
                  <StatusChip tone="ok">{rollup.open} in flight</StatusChip>
                ) : (
                  <StatusChip tone="ok">All completed</StatusChip>
                )}
              </div>
            </div>
          </>
        }
        cells={[
          { label: "Campaigns", value: rollup.total },
          { label: "In progress", value: rollup.inProgress },
          {
            label: "Overdue",
            value: rollup.overdue,
            delta:
              rollup.overdue > 0 ? (
                <span className="text-danger text-xs font-semibold">
                  action
                </span>
              ) : undefined,
          },
          { label: "Access revoked", value: rollup.accessRevoked },
        ]}
      />

      <div className="mt-6">
        <IsoAccessReviewConsole campaigns={campaigns} />
      </div>
    </div>
  );
}
