import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { Section, Button, StatusChip, PageHeader } from "@/components/ui";
import { GaugeRing, StatRibbon } from "@/components/ui-kit";
import { Link } from "@/i18n/navigation";
import { ArrowLeft, ListChecks } from "lucide-react";
import { remediationRollup } from "@/lib/iso/remediation";
import { IsoRemediationBoard } from "./IsoRemediationBoard";

export const dynamic = "force-dynamic";

const arcFor = (p: number) =>
  p >= 80 ? "var(--success)" : p >= 50 ? "var(--warning)" : "var(--danger)";

export default async function IsoRemediationPage() {
  const { orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return (
      <Section>
        <h1 className="text-3xl font-extrabold tracking-tight">Remediation</h1>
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
  const rows = await prisma.isoRemediationTask.findMany({
    where: { orgId },
    orderBy: [{ priority: "desc" }, { createdAt: "asc" }],
    select: {
      id: true,
      title: true,
      detail: true,
      source: true,
      controlCode: true,
      ownerRole: true,
      priority: true,
      status: true,
      dueDate: true,
    },
  });
  const rollup = remediationRollup(rows, now);
  const tasks = rows.map((t) => ({
    ...t,
    dueDate: t.dueDate ? t.dueDate.toISOString().slice(0, 10) : null,
    overdue:
      t.status !== "done" && !!t.dueDate && t.dueDate.getTime() < now.getTime(),
  }));

  return (
    <div className="mx-auto w-full max-w-[88rem] px-4 py-7 sm:px-6">
      <Link
        href="/iso"
        className="text-muted-foreground hover:text-foreground mb-3 inline-flex items-center gap-1.5 text-sm font-medium"
      >
        <ArrowLeft className="h-4 w-4" /> ISO workspace
      </Link>

      <PageHeader
        eyebrow="Clause 10.1 — Corrective action & improvement"
        icon={<ListChecks className="h-4 w-4" />}
        title="Remediation Board"
        subtitle="A single backlog of what's left to certify. Seed tasks from the live gaps — Stage 1/2 readiness blockers, unimplemented Annex A controls and open nonconformities — then assign owners and track them to done."
      />

      <StatRibbon
        className="mb-4"
        lead={
          <>
            <GaugeRing
              pct={rollup.donePct}
              size={76}
              thickness={0.13}
              arc={arcFor(rollup.donePct)}
            >
              <span className="text-base font-bold tabular-nums">
                {rollup.donePct}%
              </span>
            </GaugeRing>
            <div>
              <p className="text-sm font-semibold">Remediation done</p>
              <p className="text-muted-foreground text-xs">tasks completed</p>
              <div className="mt-1.5">
                {rollup.total === 0 ? (
                  <StatusChip tone="risk">No tasks yet</StatusChip>
                ) : rollup.overdue > 0 ? (
                  <StatusChip tone="bad">{rollup.overdue} overdue</StatusChip>
                ) : (
                  <StatusChip tone="ok">On track</StatusChip>
                )}
              </div>
            </div>
          </>
        }
        cells={[
          { label: "Total", value: rollup.total },
          { label: "To do", value: rollup.todo },
          { label: "In progress", value: rollup.inProgress },
          {
            label: "Overdue",
            value: (
              <span className={rollup.overdue > 0 ? "text-danger" : ""}>
                {rollup.overdue}
              </span>
            ),
          },
        ]}
      />

      <div className="mt-6">
        <IsoRemediationBoard tasks={tasks} />
      </div>
    </div>
  );
}
