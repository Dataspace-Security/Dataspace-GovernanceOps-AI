import { Link } from "@/i18n/navigation";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { Section, Button, KPICard, PageHeader } from "@/components/ui";
import { Activity } from "lucide-react";
import { getSebiCategory } from "@/lib/sebi/assessment";
import {
  summarizeSocReviews,
  socEfficacyCadence,
  type SocType,
  type SocReviewStatus,
} from "@/lib/sebi/soc-efficacy";
import { SocEfficacyRegister, type SocReviewRow } from "./SocEfficacyRegister";

export const dynamic = "force-dynamic";

const CADENCE_LABEL: Record<string, string> = {
  half_yearly: "half-yearly",
  annual: "yearly",
};

export default async function SebiSocEfficacyPage() {
  const { orgId } = await requireOrg();

  if (!(await hasFrameworkEntitlement(orgId, "sebi_cscrf"))) {
    return (
      <Section>
        <PageHeader
          eyebrow="SOC efficacy"
          icon={<Activity className="h-3.5 w-3.5" />}
          title="SOC Functional Efficacy"
          subtitle="Add SEBI CSCRF to your plan to record SOC functional-efficacy reviews."
        />
        <Link href="/frameworks" className="mt-4 inline-block">
          <Button>Go to Framework Catalog</Button>
        </Link>
      </Section>
    );
  }

  const reviews = await prisma.sebiSocEfficacyReview.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
  });
  const category = await getSebiCategory(orgId).catch(() => null);
  const cadence = category ? socEfficacyCadence(category) : null;

  const rows: SocReviewRow[] = reviews.map((r) => ({
    id: r.id,
    periodLabel: r.periodLabel,
    socType: r.socType as SocType,
    status: r.status as SocReviewStatus,
    efficacyPercent: r.efficacyPercent,
    reviewedAt: r.reviewedAt ? r.reviewedAt.toISOString() : null,
    submittedAt: r.submittedAt ? r.submittedAt.toISOString() : null,
    reportRef: r.reportRef,
    notes: r.notes,
  }));

  const summary = summarizeSocReviews(
    reviews.map((r) => ({
      status: r.status as SocReviewStatus,
      efficacyPercent: r.efficacyPercent,
    })),
  );

  return (
    <Section>
      <PageHeader
        eyebrow="SOC efficacy"
        icon={<Activity className="h-3.5 w-3.5" />}
        title="SOC Functional Efficacy"
        subtitle={
          <>
            Functional efficacy of the SOC measured by the quantifiable
            Annexure-N method.
            {cadence
              ? ` Your RE category reviews ${CADENCE_LABEL[cadence]}.`
              : ""}
          </>
        }
        actions={
          <Link href="/sebi">
            <Button variant="secondary">Back to workspace</Button>
          </Link>
        }
      />

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KPICard label="Reviews" value={summary.total} />
        <KPICard label="Submitted" value={summary.submitted} />
        <KPICard label="In progress" value={summary.inProgress} />
        <KPICard
          label="Latest efficacy"
          value={
            summary.latestEfficacy !== null ? `${summary.latestEfficacy}%` : "—"
          }
          variant={
            summary.latestEfficacy !== null && summary.latestEfficacy >= 60
              ? "success"
              : "default"
          }
        />
      </div>

      <SocEfficacyRegister rows={rows} />
    </Section>
  );
}
