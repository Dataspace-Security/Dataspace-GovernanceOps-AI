import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { Section, Button, StatusChip, PageHeader } from "@/components/ui";
import { GaugeRing, StatRibbon } from "@/components/ui-kit";
import { Link } from "@/i18n/navigation";
import { ArrowLeft, Layers } from "lucide-react";
import { reviewRollup, reviewInputCompleteness } from "@/lib/iso/review";
import { IsoReviewConsole } from "./IsoReviewConsole";
import { IsoMrPackDraft } from "./IsoMrPackDraft";

export const dynamic = "force-dynamic";

const arcFor = (p: number) =>
  p >= 80 ? "var(--success)" : p >= 50 ? "var(--warning)" : "var(--danger)";

export default async function IsoManagementReviewPage() {
  const { orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return (
      <Section>
        <h1 className="text-3xl font-extrabold tracking-tight">
          Management Review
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

  const reviewsRaw = await prisma.isoManagementReview.findMany({
    where: { orgId },
    orderBy: { heldOn: "desc" },
    include: {
      items: { orderBy: { id: "asc" } },
    },
  });

  const rollup = reviewRollup(
    reviewsRaw.map((r) => ({
      items: r.items.map((i) => ({ kind: i.kind, status: i.status })),
    })),
  );

  const reviews = reviewsRaw.map((r) => ({
    id: r.id,
    heldOn: r.heldOn.toISOString().slice(0, 10),
    attendees: r.attendees,
    inputs: (r.inputs ?? {}) as Record<string, boolean>,
    inputsCoveredPct: reviewInputCompleteness(
      r.inputs as Record<string, boolean>,
    ),
    items: r.items.map((i) => ({
      id: i.id,
      kind: i.kind,
      text: i.text,
      ownerRole: i.ownerRole,
      status: i.status,
    })),
  }));

  const avgInputsCoveredPct = reviews.length
    ? Math.round(
        reviews.reduce((sum, r) => sum + r.inputsCoveredPct, 0) /
          reviews.length,
      )
    : 0;

  return (
    <div className="mx-auto w-full max-w-[84rem] px-4 py-7 sm:px-6">
      <Link
        href="/iso"
        className="text-muted-foreground hover:text-foreground mb-3 inline-flex items-center gap-1.5 text-sm font-medium"
      >
        <ArrowLeft className="h-4 w-4" /> ISO workspace
      </Link>

      <PageHeader
        eyebrow="Clause 9.3 — Management Review"
        icon={<Layers className="h-4 w-4" />}
        title="Management Review"
        subtitle="Record periodic top-management reviews (clause 9.3): the required inputs, decisions and actions, with minutes as evidence."
      />

      <StatRibbon
        className="mb-4"
        lead={
          <>
            <GaugeRing
              pct={avgInputsCoveredPct}
              size={76}
              thickness={0.13}
              arc={arcFor(avgInputsCoveredPct)}
            >
              <span className="text-base font-bold tabular-nums">
                {avgInputsCoveredPct}%
              </span>
            </GaugeRing>
            <div>
              <p className="text-sm font-semibold">9.3 inputs covered</p>
              <p className="text-muted-foreground text-xs">
                average across reviews held
              </p>
              <div className="mt-1.5">
                {rollup.total === 0 ? (
                  <StatusChip tone="risk">
                    No management review held yet
                  </StatusChip>
                ) : (
                  <StatusChip tone="ok">{rollup.total} on record</StatusChip>
                )}
              </div>
            </div>
          </>
        }
        cells={[
          { label: "Reviews held", value: rollup.total },
          { label: "Decisions", value: rollup.decisions },
          { label: "Open actions", value: rollup.openActions },
        ]}
      />

      <IsoMrPackDraft />

      <div className="mt-6">
        <IsoReviewConsole reviews={reviews} />
      </div>
    </div>
  );
}
