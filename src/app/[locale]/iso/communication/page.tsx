import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { Section, Button, StatusChip, PageHeader } from "@/components/ui";
import { GaugeRing, StatRibbon } from "@/components/ui-kit";
import { Link } from "@/i18n/navigation";
import { ArrowLeft, Megaphone } from "lucide-react";
import {
  communicationRollup,
  communicationFreshness,
} from "@/lib/iso/communication";
import { IsoCommunicationConsole } from "./IsoCommunicationConsole";

export const dynamic = "force-dynamic";

const arcFor = (p: number) =>
  p >= 80 ? "var(--success)" : p >= 50 ? "var(--warning)" : "var(--danger)";

export default async function IsoCommunicationPage() {
  const { orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return (
      <Section>
        <h1 className="text-3xl font-extrabold tracking-tight">
          Communication Plan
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
  const rows = await prisma.isoCommunication.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      topic: true,
      direction: true,
      audience: true,
      channel: true,
      cadence: true,
      ownerRole: true,
      lastCommunicatedAt: true,
      controlCodes: true,
      status: true,
    },
  });
  const rollup = communicationRollup(rows, now);
  // Compute freshness server-side (single `now`) and serialise dates.
  const communications = rows.map((r) => ({
    ...r,
    lastCommunicatedAt: r.lastCommunicatedAt
      ? r.lastCommunicatedAt.toISOString().slice(0, 10)
      : null,
    freshness: communicationFreshness(r.lastCommunicatedAt, r.cadence, now),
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
        eyebrow="Clause 7.4 — Communication"
        icon={<Megaphone className="h-4 w-4" />}
        title="Communication Plan"
        subtitle="Determine the internal and external communications relevant to the ISMS (clause 7.4): what to communicate, when, with whom, who communicates and through which channel. Log each communication to keep the plan current."
      />

      <StatRibbon
        className="mb-4"
        lead={
          <>
            <GaugeRing
              pct={rollup.currentPct}
              size={76}
              thickness={0.13}
              arc={arcFor(rollup.currentPct)}
            >
              <span className="text-base font-bold tabular-nums">
                {rollup.currentPct}%
              </span>
            </GaugeRing>
            <div>
              <p className="text-sm font-semibold">Communications current</p>
              <p className="text-muted-foreground text-xs">
                share kept up to date
              </p>
              <div className="mt-1.5">
                {!rollup.hasPlan ? (
                  <StatusChip tone="risk">No communications planned</StatusChip>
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
          { label: "Communications", value: rollup.active },
          {
            label: "Internal / external",
            value: `${rollup.internal} / ${rollup.external}`,
          },
          { label: "Current", value: `${rollup.currentPct}%` },
          { label: "Performed", value: rollup.performed },
        ]}
      />

      <IsoCommunicationConsole communications={communications} />
    </div>
  );
}
