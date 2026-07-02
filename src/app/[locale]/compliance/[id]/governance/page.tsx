import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasPlanFeature, upgradePlanFor } from "@/lib/billing";
import { getAssessmentForOrg, groupByControl } from "@/lib/compliance/queries";
import { scoreForAssessment } from "@/lib/compliance/engine";
import {
  buildHeatMap,
  riskZone,
  computeMaturity,
  type RiskRating,
} from "@/lib/governance";
import { Section } from "@/components/ui";
import { FeatureUpsell } from "@/components/FeatureUpsell";
import { AssessmentGovernance } from "./AssessmentGovernance";

export const dynamic = "force-dynamic";

const LEVELS: RiskRating[] = ["high", "med", "low"]; // rows top→bottom
const IMPACTS: RiskRating[] = ["low", "med", "high"]; // cols left→right

export default async function AssessmentGovernancePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { orgId } = await requireOrg();
  const { id } = await params;
  const t = await getTranslations();

  if (!(await hasPlanFeature(orgId, "governance"))) {
    return (
      <FeatureUpsell
        title={t("Nav.governance")}
        description={t("Stubs.governance")}
        upgradeTo={upgradePlanFor("governance")}
      />
    );
  }

  const a = await getAssessmentForOrg(id, orgId);
  if (!a) notFound();
  const groups = groupByControl(a);

  // Heat map from open controls.
  const inputs = groups
    .filter((g) =>
      g.items.some(
        (i) =>
          i.applicable &&
          (i.status === "not_implemented" || i.status === "partial"),
      ),
    )
    .map((g) => ({
      controlTitle: g.control.title,
      riskWeight: g.control.riskWeight,
      status: g.items.some((i) => i.status === "not_implemented")
        ? ("not_implemented" as const)
        : ("partial" as const),
    }));
  const grid = buildHeatMap(inputs);
  const cells = LEVELS.flatMap((likelihood) =>
    IMPACTS.map((impact) => {
      const controls = grid[`${likelihood}:${impact}`] ?? [];
      return {
        likelihood,
        impact,
        zone: riskZone(likelihood, impact),
        controls,
      };
    }),
  );

  // Maturity model.
  const score = await scoreForAssessment(id);
  const maturity = score
    ? computeMaturity(score.overall, score.perCategory)
    : null;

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
        assessmentId={id}
        heatMap={{ levels: LEVELS, impacts: IMPACTS, cells }}
        maturity={maturity}
      />
    </Section>
  );
}
