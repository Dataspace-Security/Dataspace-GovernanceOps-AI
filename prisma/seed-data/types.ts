// Shape of the seeded DPDP control library. The rule engine (Sprint 2) reads
// `applicabilityRules`; `dependsOn` references other controls by `code`.

export type QuestionDef = {
  text: string;
  helpText?: string;
  evidenceRequired?: boolean;
};

/**
 * `applicabilityRules` is a small declarative predicate the Sprint-2 rule
 * engine evaluates against the company profile / scope. Supported shapes:
 *   { always: true }                         — applies to every assessment
 *   { when: { processesChildren: true } }    — applies only when the flag holds
 * Keys map to CompanyProfile booleans (usesProcessors, crossBorder,
 * doesMarketing, processesChildren, likelySDF, processesEmployees, …).
 */
export type ApplicabilityRule =
  | { always: true }
  | { when: Record<string, boolean> };

export type ControlDef = {
  code: string;
  category: string;
  title: string;
  description: string;
  riskWeight: number; // 1 (low) … 5 (critical)
  applicabilityRules: ApplicabilityRule;
  evidence?: string; // typical evidence artefacts auditors expect
  owner?: string; // default accountable role
  department?: string;
  frequency?: string; // review cadence
  dpdpReference: string; // DPDP Act 2023 section, e.g. "s.5"
  penaltyExposure?: string; // indicative penalty band under the Schedule
  dependsOn?: string[]; // codes of prerequisite controls
  questions: QuestionDef[];
};
