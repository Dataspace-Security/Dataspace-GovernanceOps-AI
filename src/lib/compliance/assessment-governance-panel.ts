import { hasPlanFeature } from "@/lib/billing";
import { getAssessmentForOrg, groupByControl } from "@/lib/compliance/queries";
import { scoreForAssessment } from "@/lib/compliance/engine";
import {
  buildHeatMap,
  riskZone,
  computeMaturity,
  dataStoreRiskInputs,
  type RiskRating,
} from "@/lib/governance";
import { getDataStores } from "@/lib/governance/data-store-queries";

const LEVELS: RiskRating[] = ["high", "med", "low"];
const IMPACTS: RiskRating[] = ["low", "med", "high"];

export type AssessmentGovernancePanel = {
  entitled: boolean;
  heatMap: {
    levels: RiskRating[];
    impacts: RiskRating[];
    cells: {
      likelihood: RiskRating;
      impact: RiskRating;
      zone: "low" | "med" | "high";
      controls: string[];
    }[];
  } | null;
  maturity: {
    currentLevel: string;
    targetLevel: string;
    byDimension: { name: string; score: number; level: string }[];
    estimatedEffortMonths: number;
  } | null;
};

/**
 * Data for the assessment Governance tab / page — feature gate + heat map +
 * maturity. Returns null when the assessment is not in the org.
 */
export async function buildAssessmentGovernancePanel(
  assessmentId: string,
  orgId: string,
): Promise<AssessmentGovernancePanel | null> {
  const a = await getAssessmentForOrg(assessmentId, orgId);
  if (!a) return null;

  if (!(await hasPlanFeature(orgId, "governance"))) {
    return { entitled: false, heatMap: null, maturity: null };
  }

  const groups = groupByControl(a);
  const controlInputs = groups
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

  // Also pull risk from the org's data stores — this makes the heat map
  // reflect actual data exposure even before controls are assessed.
  const stores = await getDataStores(orgId);
  const storeInputs = dataStoreRiskInputs(stores);

  const allInputs = [...controlInputs, ...storeInputs];
  const grid = buildHeatMap(allInputs);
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

  const score = await scoreForAssessment(assessmentId);
  const maturity = score
    ? computeMaturity(score.overall, score.perCategory)
    : null;

  return {
    entitled: true,
    heatMap: { levels: LEVELS, impacts: IMPACTS, cells },
    maturity,
  };
}
