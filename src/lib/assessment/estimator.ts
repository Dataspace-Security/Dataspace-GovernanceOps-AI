import type { EffortLevel, Estimate } from "./types";

export type EstimatorInput = {
  readinessScore: number;
  openGaps: number;
  highPriorityGaps: number;
};

const BUDGET_BANDS: Record<EffortLevel, string> = {
  low: "₹1L–₹3L",
  med: "₹3L–₹8L",
  high: "₹8L–₹20L",
};

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

/**
 * Deterministic Compliance Readiness Estimator: maps the score + open
 * high-priority gaps to Effort, Timeline (days) and a Budget band. Pure.
 */
export function estimate(input: EstimatorInput): Estimate {
  const { readinessScore, openGaps, highPriorityGaps } = input;

  let effort: EffortLevel;
  if (readinessScore >= 75 && highPriorityGaps <= 2) effort = "low";
  else if (readinessScore >= 45) effort = "med";
  else effort = "high";

  const estimatedDays = clamp(
    Math.round(
      highPriorityGaps * 12 + openGaps * 3 + (100 - readinessScore) * 0.5,
    ),
    30,
    180,
  );

  return {
    readinessScore,
    effort,
    estimatedDays,
    budgetBand: BUDGET_BANDS[effort],
  };
}
