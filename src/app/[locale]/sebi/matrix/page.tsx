import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Grid3x3 } from "lucide-react";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { getControlsBoard } from "@/lib/program/queries";
import { Section, PageHeader } from "@/components/ui";
import { CoverageMatrix } from "../../controls/CoverageMatrix";

export const dynamic = "force-dynamic";

/**
 * SEBI CSCRF compliance matrix — every CSCRF standard in the SEBI assessment
 * as a status heat-grid. Cell colour is the standard's live assessment status,
 * so closing a remediation task moves this grid. DPDP-library controls are
 * deliberately excluded (they live in the DPDP workspace's matrix), even when
 * crosswalked to SEBI.
 */
export default async function SebiMatrixPage() {
  const { orgId } = await requireOrg();
  const locale = await getLocale();

  if (!(await hasFrameworkEntitlement(orgId, "sebi_cscrf"))) {
    redirect(`/${locale}/sebi`);
  }

  // Native CSCRF standards only — DPDP-library controls (even when crosswalked
  // to SEBI) belong to the DPDP workspace's matrix, not this one.
  const cards = await getControlsBoard(orgId, "sebi_cscrf");
  const frameworks = [...new Set(cards.flatMap((c) => c.frameworks))].sort();
  const tf = await getTranslations("Frameworks");
  const fwLabel = (key: string) => {
    try {
      return tf(key);
    } catch {
      return key.toUpperCase();
    }
  };

  return (
    <Section>
      <PageHeader
        eyebrow="Compliance matrix"
        icon={<Grid3x3 className="h-3.5 w-3.5" />}
        title="Compliance Matrix"
        subtitle="Every CSCRF standard in your assessment with its live status — green implemented, amber partial, red open. Closing a remediation task moves this grid."
      />

      <div className="mt-6">
        {cards.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            No SEBI assessment yet — start one from the workspace to populate
            the matrix.
          </p>
        ) : (
          <CoverageMatrix
            cards={cards}
            frameworks={frameworks}
            fwLabel={fwLabel}
          />
        )}
      </div>
    </Section>
  );
}
