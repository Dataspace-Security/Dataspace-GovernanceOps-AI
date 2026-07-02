import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { Section, Button, StatusChip, PageHeader } from "@/components/ui";
import { GaugeRing, StatRibbon } from "@/components/ui-kit";
import { Link } from "@/i18n/navigation";
import { ArrowLeft, Lightbulb, Check, X } from "lucide-react";
import {
  awarenessRollup,
  awarenessFreshness,
  completionPct,
} from "@/lib/iso/awareness";
import { IsoAwarenessConsole } from "./IsoAwarenessConsole";

export const dynamic = "force-dynamic";

const arcFor = (p: number) =>
  p >= 80 ? "var(--success)" : p >= 50 ? "var(--warning)" : "var(--danger)";

export default async function IsoAwarenessPage() {
  const { orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return (
      <Section>
        <h1 className="text-3xl font-extrabold tracking-tight">
          Awareness Programme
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
  const rows = await prisma.isoAwarenessActivity.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      topic: true,
      audience: true,
      method: true,
      cadence: true,
      coversPolicy: true,
      coversContribution: true,
      coversImplications: true,
      audienceSize: true,
      completedCount: true,
      ownerRole: true,
      lastDeliveredAt: true,
      controlCodes: true,
      status: true,
    },
  });
  const rollup = awarenessRollup(rows, now);
  const activities = rows.map((r) => ({
    ...r,
    lastDeliveredAt: r.lastDeliveredAt
      ? r.lastDeliveredAt.toISOString().slice(0, 10)
      : null,
    freshness: awarenessFreshness(r.lastDeliveredAt, r.cadence, now),
    completion: completionPct(r.completedCount, r.audienceSize),
  }));
  const topicsCovered = [
    rollup.coversPolicy,
    rollup.coversContribution,
    rollup.coversImplications,
  ].filter(Boolean).length;

  return (
    <div className="mx-auto w-full max-w-[84rem] px-4 py-7 sm:px-6">
      <Link
        href="/iso"
        className="text-muted-foreground hover:text-foreground mb-3 inline-flex items-center gap-1.5 text-sm font-medium"
      >
        <ArrowLeft className="h-4 w-4" /> ISO workspace
      </Link>

      <PageHeader
        eyebrow="Clause 7.3 — Awareness"
        icon={<Lightbulb className="h-4 w-4" />}
        title="Awareness Programme"
        subtitle="Make everyone working under your control aware of the information security policy, their contribution to the ISMS, and the implications of not conforming (clause 7.3). Track each activity's audience, cadence, the three required topics it covers, and completion."
      />

      <StatRibbon
        className="mb-4"
        lead={
          <>
            <GaugeRing
              pct={rollup.avgCompletionPct}
              size={76}
              thickness={0.13}
              arc={arcFor(rollup.avgCompletionPct)}
            >
              <span className="text-base font-bold tabular-nums">
                {rollup.avgCompletionPct}%
              </span>
            </GaugeRing>
            <div>
              <p className="text-sm font-semibold">Awareness completion</p>
              <p className="text-muted-foreground text-xs">
                average across active activities
              </p>
              <div className="mt-1.5">
                {!rollup.hasProgramme ? (
                  <StatusChip tone="risk">No awareness activity</StatusChip>
                ) : !rollup.coversAllTopics ? (
                  <StatusChip tone="risk">7.3 topics incomplete</StatusChip>
                ) : rollup.overdue > 0 ? (
                  <StatusChip tone="bad">{rollup.overdue} overdue</StatusChip>
                ) : (
                  <StatusChip tone="ok">Up to date</StatusChip>
                )}
              </div>
            </div>
          </>
        }
        cells={[
          { label: "Activities", value: rollup.active },
          { label: "Delivered", value: rollup.delivered },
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
          { label: "7.3 topics", value: `${topicsCovered}/3` },
        ]}
      />

      {/* clause 7.3 a/b/c coverage chips */}
      <div className="mb-6 flex flex-wrap gap-2">
        <TopicChip label="a) Policy" on={rollup.coversPolicy} />
        <TopicChip label="b) Contribution" on={rollup.coversContribution} />
        <TopicChip label="c) Implications" on={rollup.coversImplications} />
      </div>

      <IsoAwarenessConsole activities={activities} />
    </div>
  );
}

function TopicChip({ label, on }: { label: string; on: boolean }) {
  return (
    <StatusChip tone={on ? "ok" : "idle"} icon={on ? <Check /> : <X />}>
      {label}
    </StatusChip>
  );
}
