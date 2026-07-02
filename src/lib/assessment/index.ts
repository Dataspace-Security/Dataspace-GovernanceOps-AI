// Pure, AI-free, DB-free assessment engine. The API layer maps Prisma rows to
// these inputs and persists the outputs.
export * from "./types";
export { classifyOrg } from "./classify";
export { isApplicable, selectControls } from "./rules";
export {
  statusScore,
  maturityFromScore,
  controlScores,
  scoreAssessment,
} from "./score";
export { computeBlocked, UNMET_THRESHOLD } from "./dependency";
export { estimate, type EstimatorInput } from "./estimator";
export { buildActionPlan } from "./actionPlan";

import type {
  EngineControl,
  EngineItem,
  ProfileFlags,
  Priority,
} from "./types";

/** High-priority open gaps = controls (riskWeight ≥ 4) with an open applicable item. */
export function highPriorityGapCount(
  controls: EngineControl[],
  items: EngineItem[],
): number {
  const heavy = new Set(
    controls.filter((c) => c.riskWeight >= 4).map((c) => c.id),
  );
  const flagged = new Set<string>();
  for (const it of items) {
    if (!it.applicable || it.status === "na") continue;
    if (
      heavy.has(it.controlId) &&
      (it.status === "not_implemented" || it.status === "partial")
    ) {
      flagged.add(it.controlId);
    }
  }
  return flagged.size;
}

/** Re-export the priority ordering for callers that sort outside the engine. */
export const PRIORITY_ORDER: Priority[] = ["critical", "high", "med", "low"];

export type { ProfileFlags };
