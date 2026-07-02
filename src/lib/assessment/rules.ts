import type { ApplicabilityRule, EngineControl, ProfileFlags } from "./types";

/**
 * Evaluate a control's applicability rule against the profile flags. Pure.
 *   { always: true }                  → always applicable
 *   { when: { processesChildren: true } } → applicable iff every key matches
 */
export function isApplicable(
  rule: ApplicabilityRule,
  flags: ProfileFlags,
): boolean {
  if ("always" in rule) return rule.always === true;
  const conditions = rule.when ?? {};
  return Object.entries(conditions).every(
    ([key, expected]) =>
      (flags as unknown as Record<string, unknown>)[key] === expected,
  );
}

/**
 * Select the universal controls that apply to this assessment: applicable by
 * profile AND mapped to at least one framework in scope. Pure — the rule-engine
 * contract from API-SPEC.md (`selectControls`).
 */
export function selectControls(
  controls: EngineControl[],
  flags: ProfileFlags,
  frameworkIds: string[],
): EngineControl[] {
  const inScope = new Set(frameworkIds);
  return controls.filter(
    (c) =>
      c.frameworkIds.some((f) => inScope.has(f)) &&
      isApplicable(c.applicabilityRules, flags),
  );
}
