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
 * DPDP Act sections that impose no duty on a Data Fiduciary — processing by the
 * State, exemptions, voluntary undertaking, penalties, offences, appeals, the
 * Appellate Tribunal, miscellaneous, rule-making power, directions, transitional
 * provisions and repeal. They stay in the catalog for reference but are never
 * assessable: scoring them inflated the question count, depressed readiness and
 * produced tasks like "Implement Repeal (S30)".
 */
export const INFORMATIONAL_CONTROL_CODES: ReadonlySet<string> = new Set([
  "DPDP-S18",
  "DPDP-S20",
  "DPDP-S21",
  "DPDP-S22",
  "DPDP-S23",
  "DPDP-S24",
  "DPDP-S25",
  "DPDP-S26",
  "DPDP-S27",
  "DPDP-S28",
  "DPDP-S29",
  "DPDP-S30",
]);

export function isInformationalControl(code: string): boolean {
  return INFORMATIONAL_CONTROL_CODES.has(code);
}

/**
 * Select the universal controls that apply to this assessment: applicable by
 * profile AND mapped to at least one framework in scope AND an actual duty
 * (informational Act sections are excluded). Pure — the rule-engine contract
 * from API-SPEC.md (`selectControls`).
 */
export function selectControls(
  controls: EngineControl[],
  flags: ProfileFlags,
  frameworkIds: string[],
): EngineControl[] {
  const inScope = new Set(frameworkIds);
  return controls.filter(
    (c) =>
      !isInformationalControl(c.code) &&
      c.frameworkIds.some((f) => inScope.has(f)) &&
      isApplicable(c.applicabilityRules, flags),
  );
}
