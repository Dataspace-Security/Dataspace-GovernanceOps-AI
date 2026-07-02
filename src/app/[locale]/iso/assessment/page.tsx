import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { getOrCreateIsoAssessment } from "@/lib/iso/assessment";
import { buildAssessmentView } from "@/lib/compliance/assessment-view";
import { Link } from "@/i18n/navigation";
import { ArrowLeft } from "lucide-react";
import { NewControlsBanner } from "@/components/NewControlsBanner";
import { AssessmentView } from "../../compliance/[id]/AssessmentView";
import { ISO_27001_CLAUSES } from "@/lib/iso/catalog";

export const dynamic = "force-dynamic";

/**
 * ISO/IEC 27001 ISMS conformance assessment — rendered IN PLACE under /iso so
 * the workspace keeps the ISO sidebar (rather than redirecting to /compliance,
 * which would swap in the DPDP nav). Scoped to the management-system clauses
 * 4–10; Annex A lives in the Statement of Applicability.
 */
export default async function IsoAssessmentPage() {
  const { orgId } = await requireOrg();
  const locale = await getLocale();

  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    redirect(`/${locale}/iso`);
  }

  // Conformance against clauses 4–10 presumes a defined ISMS scope (clause 4),
  // so require the scope to be set first — mirrors SEBI requiring the RE profile.
  const profile = await prisma.isoProfile.findUnique({
    where: { orgId },
    select: { scope: true, riskMethod: true },
  });
  if (!profile) {
    redirect(`/${locale}/iso/scope`);
  }

  const assessmentId = await getOrCreateIsoAssessment(orgId);
  const view = await buildAssessmentView(assessmentId, orgId);
  if (!view) {
    redirect(`/${locale}/iso`);
  }

  const clauseCount = ISO_27001_CLAUSES.length;
  const scopeExcerpt =
    profile.scope.length > 240
      ? profile.scope.slice(0, 237) + "…"
      : profile.scope;

  return (
    <div className="mx-auto w-full max-w-[84rem] px-4 py-7 sm:px-6">
      <Link
        href="/iso"
        className="text-muted-foreground hover:text-foreground mb-3 inline-flex items-center gap-1.5 text-sm font-medium"
      >
        <ArrowLeft className="h-4 w-4" /> ISO workspace
      </Link>
      <NewControlsBanner assessmentId={assessmentId} />
      <AssessmentView
        view={view}
        hideProgramLinks
        hideActionPlan
        hideHeaderActions
        checklistLayout="master-detail"
        checklistTabLabel="Clause"
        eyebrow="ISO/IEC 27001 · ISMS conformance"
        classificationPanel={{
          title: "ISMS conformance scope",
          label: "Clauses 4–10 (management system)",
          note: "This assessment covers the mandatory management-system clauses. Annex A controls are governed by your Statement of Applicability.",
          rows: [
            { label: "Clauses in scope", value: `${clauseCount} sub-clauses` },
            { label: "Defined ISMS scope", value: scopeExcerpt || "—" },
            {
              label: "Risk method",
              value: profile.riskMethod || "Not set",
            },
          ],
        }}
      />
    </div>
  );
}
