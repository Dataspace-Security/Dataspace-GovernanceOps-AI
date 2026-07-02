import type { ControlDef } from "./types";
import { GOVERNANCE_CONTROLS } from "./controls-governance";
import { CONSENT_CONTROLS } from "./controls-consent";
import { RIGHTS_CONTROLS } from "./controls-rights";
import { SECURITY_CONTROLS } from "./controls-security";
import { OPERATIONS_CONTROLS } from "./controls-operations";

export * from "./types";
export * from "./catalogs";
export * from "./sebi-cscrf";
export * from "./sebi-cscrf-catalog";
export * from "./iso-27001-catalog";
export * from "./reg-updates";

// The full DPDP universal control library (ordered by category).
export const DPDP_CONTROLS: ControlDef[] = [
  ...GOVERNANCE_CONTROLS,
  ...CONSENT_CONTROLS,
  ...RIGHTS_CONTROLS,
  ...SECURITY_CONTROLS,
  ...OPERATIONS_CONTROLS,
];

export const DPDP_FRAMEWORK = {
  key: "dpdp",
  name: "Digital Personal Data Protection Act, 2023",
  version: "2023 (+ 2025 Draft Rules)",
  description:
    "India's Digital Personal Data Protection Act, 2023 and the 2025 Draft Rules — the platform's first framework.",
  planTier: "free",
};

export const TOTAL_QUESTIONS = DPDP_CONTROLS.reduce(
  (n, c) => n + c.questions.length,
  0,
);
