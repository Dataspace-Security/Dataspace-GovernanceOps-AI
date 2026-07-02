import { Link } from "@/i18n/navigation";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import {
  Section,
  Button,
  KPICard,
  StatusChip,
  PageHeader,
} from "@/components/ui";
import { FileText } from "lucide-react";
import { getSebiCategory } from "@/lib/sebi/assessment";
import {
  summarizeCciFilings,
  cciFilingProfile,
  cciBand,
  type CciFilingMethod,
  type CciFilingStatus,
} from "@/lib/sebi/cci-filing";
import { CciFilingConsole, type CciFilingRow } from "./CciFilingConsole";

export const dynamic = "force-dynamic";

export default async function SebiCciFilingsPage() {
  const { orgId } = await requireOrg();

  if (!(await hasFrameworkEntitlement(orgId, "sebi_cscrf"))) {
    return (
      <Section>
        <PageHeader
          eyebrow="CCI filings"
          icon={<FileText className="h-3.5 w-3.5" />}
          title="SEBI CCI Filings"
          subtitle="Add SEBI CSCRF to your plan to manage Cyber Capability Index filings."
        />
        <Link href="/frameworks" className="mt-4 inline-block">
          <Button>Go to Framework Catalog</Button>
        </Link>
      </Section>
    );
  }

  const filings = await prisma.sebiCciFiling.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
  });
  const category = await getSebiCategory(orgId).catch(() => null);
  const profile = category ? cciFilingProfile(category) : null;

  const rows: CciFilingRow[] = filings.map((f) => ({
    id: f.id,
    periodLabel: f.periodLabel,
    method: f.method as CciFilingMethod,
    status: f.status as CciFilingStatus,
    indexValue: f.indexValue,
    band: f.band,
    assessedAt: f.assessedAt ? f.assessedAt.toISOString() : null,
    itCommitteeApprovedAt: f.itCommitteeApprovedAt
      ? f.itCommitteeApprovedAt.toISOString()
      : null,
    submittedAt: f.submittedAt ? f.submittedAt.toISOString() : null,
    notes: f.notes,
  }));

  const summary = summarizeCciFilings(
    filings.map((f) => ({
      status: f.status as CciFilingStatus,
      indexValue: f.indexValue,
    })),
  );
  const latestBand =
    summary.latestIndex !== null ? cciBand(summary.latestIndex) : null;

  return (
    <Section>
      <PageHeader
        eyebrow="CCI filings"
        icon={<FileText className="h-3.5 w-3.5" />}
        title="SEBI CCI Filings"
        subtitle="Cyber Capability Index filing cycles (Annexure-K). The CCI applies to MIIs (third-party assessment, half-yearly) and Qualified REs (self-assessment, yearly). Each filing snapshots the computed index + maturity band through the assess → approve → submit lifecycle."
        actions={
          <Link href="/sebi">
            <Button variant="secondary">Back to workspace</Button>
          </Link>
        }
      />
      {profile && !profile.applies && (
        <p className="mt-2 text-sm">
          <StatusChip tone="idle">
            CCI does not apply to your RE category
          </StatusChip>
        </p>
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KPICard label="Filings" value={summary.total} />
        <KPICard label="Submitted" value={summary.submitted} />
        <KPICard label="In progress" value={summary.inProgress} />
        <KPICard
          label={
            latestBand ? `Latest index · ${latestBand.label}` : "Latest index"
          }
          value={summary.latestIndex ?? "—"}
        />
      </div>

      <CciFilingConsole rows={rows} defaultMethod={profile?.method ?? "self"} />
    </Section>
  );
}
