import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { Section, Button, StatusChip, PageHeader } from "@/components/ui";
import { GaugeRing, StatRibbon } from "@/components/ui-kit";
import { Link } from "@/i18n/navigation";
import { ArrowLeft, Download, Paperclip } from "lucide-react";
import { getIsoEvidenceHub } from "@/lib/iso/queries";
import { IsoEvidenceConsole } from "./IsoEvidenceConsole";

export const dynamic = "force-dynamic";

const arcFor = (p: number) =>
  p >= 80 ? "var(--success)" : p >= 50 ? "var(--warning)" : "var(--danger)";

export default async function IsoEvidenceHubPage() {
  const { orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return (
      <Section>
        <h1 className="text-3xl font-extrabold tracking-tight">
          Evidence Register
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

  const hub = await getIsoEvidenceHub(orgId);
  const k = hub.kpis;

  return (
    <div className="mx-auto w-full max-w-[84rem] px-4 py-7 sm:px-6">
      <Link
        href="/iso"
        className="text-muted-foreground hover:text-foreground mb-3 inline-flex items-center gap-1.5 text-sm font-medium"
      >
        <ArrowLeft className="h-4 w-4" /> ISO workspace
      </Link>

      <PageHeader
        eyebrow="Annex A — Evidence"
        icon={<Paperclip className="h-4 w-4" />}
        title="Evidence Register"
        subtitle="Every piece of evidence across all Annex A controls, with freshness, owner and source. Filter by what needs attention before your audit. Add or remove evidence from a control's file."
        actions={
          <a
            href="/api/iso/evidence.csv"
            className="rounded-btn border-border hover:bg-surface-muted inline-flex items-center gap-1.5 border px-3 py-2 text-sm font-semibold"
          >
            <Download className="h-4 w-4" /> Export (CSV)
          </a>
        }
      />

      <StatRibbon
        className="mb-4"
        lead={
          <>
            <GaugeRing
              pct={k.coveragePct}
              size={76}
              thickness={0.13}
              arc={arcFor(k.coveragePct)}
            >
              <span className="text-base font-bold tabular-nums">
                {k.coveragePct}%
              </span>
            </GaugeRing>
            <div>
              <p className="text-sm font-semibold">Evidence coverage</p>
              <p className="text-muted-foreground text-xs">
                applicable controls evidenced
              </p>
              <div className="mt-1.5">
                {k.stale > 0 ? (
                  <StatusChip tone="risk">
                    {k.stale} stale ({k.expired} expired · {k.expiring}{" "}
                    expiring)
                  </StatusChip>
                ) : k.totalEvidence > 0 ? (
                  <StatusChip tone="ok">All evidence current</StatusChip>
                ) : (
                  <StatusChip tone="idle">No evidence yet</StatusChip>
                )}
              </div>
            </div>
          </>
        }
        cells={[
          {
            label: "Controls with evidence",
            value: `${k.controlsWithEvidence}/${k.applicableControls}`,
          },
          { label: "Evidence items", value: String(k.totalEvidence) },
          {
            label: "Owned controls",
            value: `${k.ownedControls}/${k.applicableControls}`,
          },
        ]}
      />

      <div className="mt-6">
        <IsoEvidenceConsole hub={hub} />
      </div>
    </div>
  );
}
