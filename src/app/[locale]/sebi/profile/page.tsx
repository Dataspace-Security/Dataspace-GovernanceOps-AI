import { Link } from "@/i18n/navigation";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasRole } from "@/lib/utils";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { Section, Button, PageHeader } from "@/components/ui";
import { Building2 } from "lucide-react";
import { SEBI_CSCRF_STANDARDS } from "../../../../../prisma/seed-data/sebi-cscrf-catalog";
import {
  SEBI_RE_CATEGORIES,
  SEBI_RE_TYPES,
  categoryScopeSummary,
} from "@/lib/sebi/profile";
import { SebiProfileWizard } from "./SebiProfileWizard";
import { StartSebiAssessment } from "./StartSebiAssessment";

export const dynamic = "force-dynamic";

export default async function SebiProfilePage() {
  const { user, orgId } = await requireOrg();
  const entitled = await hasFrameworkEntitlement(orgId, "sebi_cscrf");

  if (!entitled) {
    return (
      <Section>
        <PageHeader
          eyebrow="RE profile"
          icon={<Building2 className="h-3.5 w-3.5" />}
          title="SEBI CSCRF Profile"
          subtitle="SEBI CSCRF is a standalone framework. Add it to your plan to profile your Regulated Entity and scope the 90 CSCRF standards."
        />
        <Link href="/frameworks" className="mt-4 inline-block">
          <Button>Go to Framework Catalog</Button>
        </Link>
      </Section>
    );
  }

  const profile = await prisma.sebiProfile.findUnique({ where: { orgId } });

  // Per-category scope summaries over the full 90-standard catalog.
  const summaries = SEBI_RE_CATEGORIES.map((c) =>
    categoryScopeSummary(SEBI_CSCRF_STANDARDS, c.key),
  );

  return (
    <Section>
      <PageHeader
        eyebrow="RE profile"
        icon={<Building2 className="h-3.5 w-3.5" />}
        title="SEBI CSCRF Profile"
        subtitle={
          <>
            Declare your SEBI Regulated-Entity type and CSCRF category. The
            category applies SEBI&apos;s graded approach — it scopes which of
            the {SEBI_CSCRF_STANDARDS.length} CSCRF standards your assessment
            covers.
          </>
        }
      />

      <SebiProfileWizard
        reTypes={SEBI_RE_TYPES}
        categories={SEBI_RE_CATEGORIES}
        summaries={summaries}
        isAdmin={hasRole(user.role, "ADMIN")}
        initial={
          profile
            ? {
                reType: profile.reType,
                reCategory: profile.reCategory,
                categorySource: profile.categorySource,
                notes: profile.notes ?? "",
              }
            : null
        }
      />

      <StartSebiAssessment hasProfile={Boolean(profile)} />
    </Section>
  );
}
