import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { getOrCreateSebiAssessment } from "@/lib/sebi/assessment";
import { buildAssessmentView } from "@/lib/compliance/assessment-view";
import { Section } from "@/components/ui";
import { NewControlsBanner } from "@/components/NewControlsBanner";
import { AssessmentView } from "../../compliance/[id]/AssessmentView";
import {
  SEBI_RE_TYPES,
  getCategoryMeta,
  categoryScopeSummary,
  isReCategory,
} from "@/lib/sebi/profile";
import { SEBI_CSCRF_STANDARDS } from "../../../../../prisma/seed-data/sebi-cscrf-catalog";

export const dynamic = "force-dynamic";

/**
 * SEBI CSCRF assessment — rendered IN PLACE under /sebi so the workspace keeps
 * the SEBI sidebar (rather than redirecting to /compliance, which would swap in
 * the DPDP nav). Resolves (or creates) the org's graded SEBI assessment.
 */
export default async function SebiAssessmentPage() {
  const { orgId } = await requireOrg();
  const locale = await getLocale();

  if (!(await hasFrameworkEntitlement(orgId, "sebi_cscrf"))) {
    redirect(`/${locale}/sebi`);
  }

  const profile = await prisma.sebiProfile.findUnique({ where: { orgId } });
  if (!profile) {
    redirect(`/${locale}/sebi/profile`);
  }

  const assessmentId = await getOrCreateSebiAssessment(orgId);
  const view = await buildAssessmentView(assessmentId, orgId);
  if (!view) {
    redirect(`/${locale}/sebi`);
  }

  // SEBI's "classification" is the RE category + the graded scope it implies —
  // shown on the Classification tab in place of the DPDP fiduciary layout.
  const meta = isReCategory(profile.reCategory)
    ? getCategoryMeta(profile.reCategory)
    : null;
  const scope = isReCategory(profile.reCategory)
    ? categoryScopeSummary(SEBI_CSCRF_STANDARDS, profile.reCategory)
    : null;
  const reTypeLabel =
    SEBI_RE_TYPES.find((t) => t.key === profile.reType)?.label ??
    profile.reType;

  return (
    <Section>
      <NewControlsBanner assessmentId={assessmentId} />
      <AssessmentView
        view={view}
        hideProgramLinks
        eyebrow="SEBI CSCRF · Assessment"
        taskCenterHref="/sebi/tasks"
        classificationPanel={
          meta && scope
            ? {
                title: "Regulated-entity classification",
                label: meta.label,
                note:
                  (profile.categorySource === "admin_override"
                    ? "Category set by admin override."
                    : "Self-declared via the RE profile wizard.") +
                  " The category determines which CSCRF standards apply, per the circular's exemption table (Aug 20, 2024).",
                rows: [
                  { label: "RE type", value: reTypeLabel },
                  { label: "CSCRF category", value: meta.label },
                  {
                    label: "Standards in scope",
                    value: `${scope.inScope} of ${scope.total}`,
                  },
                  {
                    label: "Exempted by category",
                    value: String(scope.exemptCount),
                  },
                ],
              }
            : undefined
        }
      />
    </Section>
  );
}
