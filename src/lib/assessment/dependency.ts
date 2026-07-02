import type { EngineControl } from "./types";
import { controlScores } from "./score";
import type { EngineItem } from "./types";

/** A prerequisite is "unmet" when its control score is below this threshold. */
export const UNMET_THRESHOLD = 50;

/**
 * Determine which controls are blocked: a control is blocked when at least one of
 * its prerequisites (dependsOn) is unmet (score < threshold, or not yet scored).
 * Returns a map controlId → { blocked, blockedBy[] }. Pure.
 */
export function computeBlocked(
  controls: EngineControl[],
  items: EngineItem[],
): Map<string, { blocked: boolean; blockedBy: string[] }> {
  const scores = controlScores(controls, items);
  const byCode = new Map(controls.map((c) => [c.code, c]));

  const isUnmet = (control: EngineControl | undefined): boolean => {
    if (!control) return false; // unknown prereq → don't block
    const s = scores.get(control.id);
    return s === null || s === undefined || s < UNMET_THRESHOLD;
  };

  const out = new Map<string, { blocked: boolean; blockedBy: string[] }>();
  for (const c of controls) {
    const blockedBy = c.dependsOn.filter((depCode) =>
      isUnmet(byCode.get(depCode)),
    );
    out.set(c.id, { blocked: blockedBy.length > 0, blockedBy });
  }
  return out;
}
