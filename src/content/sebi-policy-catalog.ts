// Canonical catalog of the policy/plan documents a SEBI Regulated Entity is
// expected to maintain under the CSCRF. Every entry is tied to the official
// CSCRF standard code(s) that mandate a documented policy (see
// prisma/seed-data/sebi-cscrf-catalog.ts) — we cite the mandate, we never
// fabricate clause text. Titles/purposes are authored summaries; the actual
// documents are generated (AI, company-aware) or uploaded by the RE.
//
// `sebiPolicyType` links the entries that already ship a rule-template skeleton
// (the six in src/content/sebi-policy-templates.ts); the rest are generated from
// a grounded structural skeleton (their cited standards) or uploaded.

import type { SebiFunction } from "../../prisma/seed-data/sebi-cscrf-catalog";
import type { SebiPolicyType } from "./sebi-policy-templates";

export type SebiPolicyCatalogEntry = {
  /** Stable key — the URL segment and register key. */
  key: string;
  title: string;
  /** One-line, authored purpose (not official text). */
  purpose: string;
  /** Owning CSCRF function for grouping. */
  fn: SebiFunction;
  /** Official CSCRF standard codes that mandate this document. */
  mandatedBy: string[];
  /** Review cadence expectation (authored summary). */
  reviewCadence: string;
  /** Present when a rule-template skeleton already exists for offline drafting. */
  sebiPolicyType?: SebiPolicyType;
};

export const SEBI_POLICY_CATALOG: SebiPolicyCatalogEntry[] = [
  // ── Governance (GV) ────────────────────────────────────────────────
  {
    key: "cyber_resilience_policy",
    title: "Cyber Security & Cyber Resilience Policy",
    purpose:
      "The board-approved apex policy covering the entity's cyber security and resilience posture across all CSCRF functions.",
    fn: "GV",
    mandatedBy: ["GV.PO.S1", "GV.PO.S2"],
    reviewCadence: "At least annually and on material change.",
    sebiPolicyType: "cyber_resilience_policy",
  },
  {
    key: "cyber_risk_management_policy",
    title: "Cyber Risk Management Policy",
    purpose:
      "Establishes how cyber risks are identified, assessed, treated and tracked within the enterprise risk process, with a risk register and tolerance.",
    fn: "GV",
    mandatedBy: ["GV.PO.S3", "GV.PO.S4", "GV.RM.S1", "GV.RM.S4"],
    reviewCadence: "At least annually and as the threat landscape changes.",
  },
  {
    key: "supply_chain_security_policy",
    title: "Supply Chain / Third-Party Risk Policy",
    purpose:
      "Governs cyber risk from suppliers and outsourced agencies — risk assessment, security clauses in contracts and ongoing monitoring.",
    fn: "GV",
    mandatedBy: ["GV.SC.S1", "GV.SC.S3", "GV.SC.S8"],
    reviewCadence: "At least annually and on onboarding of critical vendors.",
  },
  {
    key: "audit_policy",
    title: "Cyber Audit Policy",
    purpose:
      "Governs the periodic cyber audit by a CERT-In empanelled organisation, the Annexure-B reporting format and closure tracking.",
    fn: "GV",
    mandatedBy: ["PR.IP.S14", "DE.CM.S5"],
    reviewCadence: "Audit conducted at the SEBI-prescribed frequency.",
    sebiPolicyType: "audit_policy",
  },

  // ── Identify (ID) ──────────────────────────────────────────────────
  {
    key: "asset_management_policy",
    title: "Asset Management Policy",
    purpose:
      "Maintains a time-bound inventory of IT/OT/IS assets with ownership and an approval chain, and prevents shadow IT.",
    fn: "ID",
    mandatedBy: ["ID.AM.S1", "ID.AM.S3", "GV.PO.S5"],
    reviewCadence: "At least annually; inventory kept continuously current.",
  },

  // ── Protect (PR) ───────────────────────────────────────────────────
  {
    key: "access_control",
    title: "Access Control Policy",
    purpose:
      "Controls access to information assets via least privilege, segregation of duties and access reviews including privileged access.",
    fn: "PR",
    mandatedBy: ["PR.AA.S1", "PR.AA.S3", "PR.AA.S5", "PR.AA.S11"],
    reviewCadence: "At least annually; access reviewed periodically.",
    sebiPolicyType: "access_control",
  },
  {
    key: "authentication_policy",
    title: "Authentication & MFA Policy",
    purpose:
      "Defines authentication strength and mandatory multi-factor authentication for untrusted-to-trusted and remote access.",
    fn: "PR",
    mandatedBy: ["PR.AA.S6", "PR.AA.S7"],
    reviewCadence: "At least annually.",
  },
  {
    key: "network_security_policy",
    title: "Network Security & Segmentation Policy",
    purpose:
      "Maintains network integrity through segmentation and a zero-trust approach to access.",
    fn: "PR",
    mandatedBy: ["PR.AA.S2", "PR.AA.S4"],
    reviewCadence: "At least annually and on material architecture change.",
  },
  {
    key: "log_management_policy",
    title: "Log Management Policy",
    purpose:
      "Defines comprehensive log generation, unique identification, protection and retention for security monitoring and forensics.",
    fn: "PR",
    mandatedBy: ["PR.AA.S8", "PR.AA.S9"],
    reviewCadence: "At least annually.",
  },
  {
    key: "data_classification_security_policy",
    title: "Data Classification & Security Policy",
    purpose:
      "Classifies data (regulatory vs IT/cyber), encrypts it at rest and in transit, and prevents data leakage.",
    fn: "PR",
    mandatedBy: ["PR.DS.S1", "PR.DS.S2", "PR.DS.S4"],
    reviewCadence: "At least annually.",
  },
  {
    key: "data_retention_disposal_policy",
    title: "Data Retention & Disposal Policy",
    purpose:
      "Governs retention periods, secure data disposal and storage-media handling SOPs.",
    fn: "PR",
    mandatedBy: ["PR.AA.S13", "PR.AA.S14"],
    reviewCadence: "At least annually.",
  },
  {
    key: "change_configuration_management_policy",
    title: "Configuration & Change Management Policy",
    purpose:
      "Maintains baseline secure configurations and governs change control across the environment.",
    fn: "PR",
    mandatedBy: ["PR.IP.S1", "PR.IP.S3"],
    reviewCadence: "At least annually.",
  },
  {
    key: "secure_sdlc_policy",
    title: "Secure Software Development Life Cycle Policy",
    purpose:
      "Embeds security across the SDLC with secure testing and certification before release.",
    fn: "PR",
    mandatedBy: ["PR.IP.S2", "PR.IP.S6"],
    reviewCadence: "At least annually.",
  },
  {
    key: "vulnerability_management_policy",
    title: "Vulnerability Management Policy",
    purpose:
      "Defines the plan for identifying, prioritising and remediating asset vulnerabilities within defined timelines.",
    fn: "PR",
    mandatedBy: ["PR.IP.S12", "ID.RA.S1"],
    reviewCadence: "At least annually.",
  },
  {
    key: "backup_recovery_policy",
    title: "Backup & Recovery Policy",
    purpose:
      "Documents the backup and recovery plan and ensures backups are implemented and restore-tested.",
    fn: "PR",
    mandatedBy: ["PR.IP.S7", "PR.IP.S8", "RC.RP.S4"],
    reviewCadence: "At least annually; restores tested periodically.",
  },
  {
    key: "awareness_training_policy",
    title: "Security Awareness & Training Policy",
    purpose:
      "Mandates cyber awareness programmes for staff and a dedicated programme for the board and senior executives.",
    fn: "PR",
    mandatedBy: ["PR.AT.S1", "PR.AT.S4"],
    reviewCadence: "At least annually; training delivered periodically.",
  },

  // ── Detect (DE) ────────────────────────────────────────────────────
  {
    key: "vapt_policy",
    title: "VAPT Policy",
    purpose:
      "Governs Vulnerability Assessment & Penetration Testing scope, cadence and closure by a CERT-In empanelled auditor.",
    fn: "DE",
    mandatedBy: ["DE.CM.S5", "PR.IP.S15"],
    reviewCadence: "Testing conducted at the SEBI-prescribed frequency.",
    sebiPolicyType: "vapt_policy",
  },

  // ── Respond (RS) ───────────────────────────────────────────────────
  {
    key: "ccmp",
    title: "Cyber Crisis Management Plan (CCMP)",
    purpose:
      "Scenario-based SOPs to detect, respond to, contain and recover from cyber crises, aligned with the national CCMP.",
    fn: "RS",
    mandatedBy: ["RS.MA.S1", "RS.AN.S2"],
    reviewCadence:
      "At least annually; tested via drills / table-top exercises.",
    sebiPolicyType: "ccmp",
  },
  {
    key: "incident_response",
    title: "Incident Response & Recovery Plan",
    purpose:
      "Defines incident-response roles, the response lifecycle and reporting to SEBI/CERT-In/NCIIPC within applicable timelines.",
    fn: "RS",
    mandatedBy: ["RS.CO.S1", "RS.CO.S2", "RS.MA.S2"],
    reviewCadence: "At least annually and after major incidents.",
    sebiPolicyType: "incident_response",
  },

  // ── Recover (RC) ───────────────────────────────────────────────────
  {
    key: "business_continuity_dr_policy",
    title: "Business Continuity & Disaster Recovery Plan",
    purpose:
      "Board-approved contingency and recovery plans with RTO/RPO objectives, exercised through periodic drills.",
    fn: "RC",
    mandatedBy: ["RS.MA.S3", "RC.RP.S1", "RC.RP.S2", "RC.RP.S3"],
    reviewCadence: "At least annually; recovery drills conducted periodically.",
  },
];

const BY_KEY = new Map(SEBI_POLICY_CATALOG.map((e) => [e.key, e]));

export function getPolicyCatalogEntry(
  key: string,
): SebiPolicyCatalogEntry | undefined {
  return BY_KEY.get(key);
}

export function isPolicyKey(key: string): boolean {
  return BY_KEY.has(key);
}
