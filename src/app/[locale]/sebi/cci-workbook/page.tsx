import { Link } from "@/i18n/navigation";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { Section, Button, PageHeader } from "@/components/ui";
import { BookOpen } from "lucide-react";
import { CCI_PARAMETERS } from "@/lib/sebi/cci";
import { CciWorkbook, type WorkbookParam } from "./CciWorkbook";

export const dynamic = "force-dynamic";

export default async function SebiCciWorkbookPage() {
  const { orgId } = await requireOrg();

  if (!(await hasFrameworkEntitlement(orgId, "sebi_cscrf"))) {
    return (
      <Section>
        <PageHeader
          eyebrow="Annexure-K"
          icon={<BookOpen className="h-3.5 w-3.5" />}
          title="CCI Workbook (Annexure-K)"
          subtitle="Add SEBI CSCRF to your plan to record the official Cyber Capability Index measured values."
        />
        <Link href="/frameworks" className="mt-4 inline-block">
          <Button>Go to Framework Catalog</Button>
        </Link>
      </Section>
    );
  }

  const measurements = await prisma.sebiCciMeasurement.findMany({
    where: { orgId },
    select: { measureId: true, measuredPercent: true },
  });
  const initial: Record<string, number> = {};
  for (const m of measurements) initial[m.measureId] = m.measuredPercent;

  const params: WorkbookParam[] = CCI_PARAMETERS.map((p) => ({
    sNo: p.sNo,
    measureId: p.measureId,
    goal: p.goal,
    measureType: p.measureType,
    target: p.target,
    weightage: p.weightage,
  }));

  return (
    <Section>
      <PageHeader
        eyebrow="Annexure-K"
        icon={<BookOpen className="h-3.5 w-3.5" />}
        title="CCI Workbook (Annexure-K)"
        subtitle="The official Cyber Capability Index filing. Enter your measured value for each of the 23 parameters; the weighted index and Table-24 maturity band update live. This is the real filing value — snapshot it into a CCI filing from the workbook."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href="/sebi/cci-filings">
              <Button variant="secondary">CCI filings</Button>
            </Link>
            <Link href="/sebi">
              <Button variant="secondary">Back to workspace</Button>
            </Link>
          </div>
        }
      />

      <CciWorkbook params={params} initial={initial} />
    </Section>
  );
}
