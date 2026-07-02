import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { Section, Button, StatusChip, PageHeader } from "@/components/ui";
import { GaugeRing, StatRibbon } from "@/components/ui-kit";
import { Link } from "@/i18n/navigation";
import { ArrowLeft, ScrollText } from "lucide-react";
import { getIsoPolicyRegister } from "@/lib/iso/policy-register";
import { IsoPolicyConsole } from "./IsoPolicyConsole";
import { IsoManualPanel } from "./IsoManualPanel";

export const dynamic = "force-dynamic";

const arcFor = (p: number) =>
  p >= 80 ? "var(--success)" : p >= 50 ? "var(--warning)" : "var(--danger)";

export default async function IsoPoliciesPage() {
  const { orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return (
      <Section>
        <h1 className="text-3xl font-extrabold tracking-tight">
          Policy Library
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

  const { items, summary } = await getIsoPolicyRegister(orgId);

  return (
    <div className="mx-auto w-full max-w-[84rem] px-4 py-7 sm:px-6">
      <Link
        href="/iso"
        className="text-muted-foreground hover:text-foreground mb-3 inline-flex items-center gap-1.5 text-sm font-medium"
      >
        <ArrowLeft className="h-4 w-4" /> ISO workspace
      </Link>

      <PageHeader
        eyebrow="Clause 5.2 / Annex A 5.1 — ISMS policies"
        icon={<ScrollText className="h-4 w-4" />}
        title="Policy Library"
        subtitle="Maintain the apex Information Security Policy (clause 5.2) and the topic-specific policies Annex A 5.1 calls for. Generate company-aware drafts, assign owners, approve and schedule reviews — every document is folded into the audit pack."
      />

      <StatRibbon
        className="mb-4"
        lead={
          <>
            <GaugeRing
              pct={summary.coverage}
              size={76}
              thickness={0.13}
              arc={arcFor(summary.coverage)}
            >
              <span className="text-base font-bold tabular-nums">
                {summary.coverage}%
              </span>
            </GaugeRing>
            <div>
              <p className="text-sm font-semibold">Policy coverage</p>
              <p className="text-muted-foreground text-xs">
                catalog documents in place
              </p>
              <div className="mt-1.5">
                {summary.inPlace === 0 ? (
                  <StatusChip tone="risk">No policies yet</StatusChip>
                ) : summary.reviewOverdue > 0 ? (
                  <StatusChip tone="bad">
                    {summary.reviewOverdue} review
                    {summary.reviewOverdue === 1 ? "" : "s"} overdue
                  </StatusChip>
                ) : (
                  <StatusChip tone="ok">
                    {summary.approved}/{summary.total} approved
                  </StatusChip>
                )}
              </div>
            </div>
          </>
        }
        cells={[
          { label: "Policies", value: summary.total },
          { label: "In place", value: summary.inPlace },
          { label: "Approved", value: summary.approved },
          {
            label: "Reviews overdue",
            value: (
              <span className={summary.reviewOverdue > 0 ? "text-danger" : ""}>
                {summary.reviewOverdue}
              </span>
            ),
          },
        ]}
      />

      <div className="mt-6">
        <IsoPolicyConsole items={items} />
      </div>

      <IsoManualPanel />
    </div>
  );
}
