import { getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/session";
import { upgradePlanFor } from "@/lib/billing";
import { buildAssessmentGovernancePanel } from "@/lib/compliance/assessment-governance-panel";
import { getAssessmentForOrg } from "@/lib/compliance/queries";
import { prisma } from "@/lib/prisma";
import { Section, Card, Button } from "@/components/ui";
import { FeatureUpsell } from "@/components/FeatureUpsell";
import { ClipboardCheck } from "lucide-react";
import { AssessmentGovernance } from "./AssessmentGovernance";

export const dynamic = "force-dynamic";

/**
 * Sidebar Governance landing — same RoPA / data-flow / domains / maturity /
 * risk heat map view previously opened via the assessment "Governance" button.
 */
export default async function GovernancePage({
  searchParams,
}: {
  searchParams: Promise<{ assessmentId?: string }>;
}) {
  const user = await requireUser();
  const t = await getTranslations();
  const { assessmentId: requestedId } = await searchParams;

  if (!user.orgId) {
    return (
      <FeatureUpsell
        isAdmin={user.role === "ADMIN" || user.role === "SUPER_ADMIN"}
        title={t("Nav.governance")}
        description={t("Stubs.governance")}
        upgradeTo={upgradePlanFor("governance")}
      />
    );
  }

  const orgId = user.orgId;

  let assessmentId = requestedId ?? null;
  if (assessmentId) {
    const owned = await prisma.assessment.findFirst({
      where: { id: assessmentId, orgId },
      select: { id: true },
    });
    if (!owned) assessmentId = null;
  }
  if (!assessmentId) {
    const latest = await prisma.assessment.findFirst({
      where: { orgId, frameworkIds: { has: "dpdp" } },
      orderBy: { createdAt: "desc" },
      select: { id: true },
    });
    assessmentId = latest?.id ?? null;
  }

  if (!assessmentId) {
    return (
      <Section>
        <h1 className="text-3xl font-extrabold tracking-tight">Governance</h1>
        <p className="text-muted-foreground mt-2">
          RoPA, data-flow mapping, domain maturity and the risk heat map for
          your assessment.
        </p>
        <Card className="mt-8 flex flex-col items-center text-center">
          <p className="text-muted-foreground max-w-sm text-sm">
            Complete an assessment first — governance tools attach to that
            assessment.
          </p>
          <Button href="/compliance" className="mt-5">
            <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
            Go to assessments
          </Button>
        </Card>
      </Section>
    );
  }

  const panel = await buildAssessmentGovernancePanel(assessmentId, orgId);
  if (!panel || !panel.entitled || !panel.heatMap) {
    return (
      <FeatureUpsell
        isAdmin={user.role === "ADMIN" || user.role === "SUPER_ADMIN"}
        title={t("Nav.governance")}
        description={t("Stubs.governance")}
        upgradeTo={upgradePlanFor("governance")}
      />
    );
  }

  const a = await getAssessmentForOrg(assessmentId, orgId);
  if (!a) {
    return (
      <FeatureUpsell
        isAdmin={user.role === "ADMIN" || user.role === "SUPER_ADMIN"}
        title={t("Nav.governance")}
        description={t("Stubs.governance")}
        upgradeTo={upgradePlanFor("governance")}
      />
    );
  }

  return (
    <Section>
      <h1 className="text-3xl font-extrabold tracking-tight">
        Governance — {a.companyProfile.name}
      </h1>
      <p className="text-muted-foreground mt-2">
        RoPA, data-flow mapping, domain maturity and the risk heat map for this
        assessment.
      </p>
      <AssessmentGovernance
        assessmentId={assessmentId}
        heatMap={panel.heatMap}
        maturity={panel.maturity}
      />
    </Section>
  );
}
