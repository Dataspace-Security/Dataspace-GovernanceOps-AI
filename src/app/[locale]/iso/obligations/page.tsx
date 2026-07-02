import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { Section, Button, StatusChip, PageHeader } from "@/components/ui";
import { GaugeRing, StatRibbon } from "@/components/ui-kit";
import { Link } from "@/i18n/navigation";
import { ArrowLeft, CalendarDays, CalendarClock } from "lucide-react";
import {
  deriveObligationStatus,
  obligationRollup,
} from "@/lib/iso/obligations";
import { IsoObligationRegister } from "./IsoObligationRegister";

export const dynamic = "force-dynamic";

const arcFor = (p: number) =>
  p >= 80 ? "var(--success)" : p >= 50 ? "var(--warning)" : "var(--danger)";

export default async function IsoObligationsPage() {
  const { orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return (
      <Section>
        <h1 className="text-3xl font-extrabold tracking-tight">
          ISMS Obligations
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
  const rows = await prisma.isoObligation.findMany({
    where: { orgId },
    orderBy: [{ status: "asc" }, { dueDate: "asc" }],
  });

  const rollup = obligationRollup(
    rows.map((o) => ({
      dueDate: o.dueDate,
      completedAt: o.completedAt,
      cadence: o.cadence,
    })),
    now,
  );

  const obligations = rows.map((o) => ({
    id: o.id,
    type: o.type,
    title: o.title,
    ownerRole: o.ownerRole,
    cadence: o.cadence,
    dueDate: o.dueDate.toISOString().slice(0, 10),
    status: deriveObligationStatus(o.dueDate, o.completedAt, now),
    completedAt: o.completedAt
      ? o.completedAt.toISOString().slice(0, 10)
      : null,
  }));

  const completionPct =
    rollup.total > 0 ? Math.round((rollup.completed / rollup.total) * 100) : 0;

  return (
    <div className="mx-auto w-full max-w-[84rem] px-4 py-7 sm:px-6">
      <Link
        href="/iso"
        className="text-muted-foreground hover:text-foreground mb-3 inline-flex items-center gap-1.5 text-sm font-medium"
      >
        <ArrowLeft className="h-4 w-4" /> ISO workspace
      </Link>

      <PageHeader
        eyebrow="Certification lifecycle"
        icon={<CalendarClock className="h-4 w-4" />}
        title="ISMS Obligations"
        subtitle="Recurring certification-lifecycle obligations — surveillance audits, recertification, internal audits, management reviews and risk reviews. Completing a recurring item rolls its next occurrence."
        actions={
          <Link href="/iso/calendar">
            <Button variant="secondary" size="sm">
              <CalendarDays className="mr-1 h-4 w-4" /> Calendar
            </Button>
          </Link>
        }
      />

      <StatRibbon
        className="mb-4"
        lead={
          <>
            <GaugeRing
              pct={completionPct}
              size={76}
              thickness={0.13}
              arc={arcFor(completionPct)}
            >
              <span className="text-base font-bold tabular-nums">
                {completionPct}%
              </span>
            </GaugeRing>
            <div>
              <p className="text-sm font-semibold">Obligations completed</p>
              <p className="text-muted-foreground text-xs">
                share of the lifecycle schedule
              </p>
              <div className="mt-1.5">
                {rollup.overdue > 0 ? (
                  <StatusChip tone="bad">{rollup.overdue} overdue</StatusChip>
                ) : rollup.due > 0 ? (
                  <StatusChip tone="risk">{rollup.due} due soon</StatusChip>
                ) : (
                  <StatusChip tone="ok">On schedule</StatusChip>
                )}
              </div>
            </div>
          </>
        }
        cells={[
          { label: "Total", value: rollup.total },
          { label: "Upcoming", value: rollup.upcoming },
          { label: "Completed", value: rollup.completed },
          {
            label: "Due soon",
            value: rollup.due,
            delta:
              rollup.due > 0 ? (
                <span className="text-warning text-xs font-semibold">
                  action
                </span>
              ) : undefined,
          },
        ]}
      />

      <div className="mt-6">
        <IsoObligationRegister obligations={obligations} />
      </div>
    </div>
  );
}
