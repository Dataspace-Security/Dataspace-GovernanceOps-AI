/**
 * SEBI CSCRF auditor evidence pack (Phase 4, SEBI-P4.3) — pure helpers for the
 * manifest a CERT-In empanelled auditor receives. The cyber audit (§4.4) must
 * cover 100% of critical systems and 25% of non-critical systems (sample), and
 * verifies CSCRF compliance per the Annexure-B format. This manifest indexes the
 * org's evidence by CSCRF function (TOR coverage) and lists the operational
 * artifacts the auditor can request.
 *
 * Pure module — no DB, no Next. The route assembles the CSV.
 */

export const CYBER_AUDIT_SCOPE_NOTE =
  "Cyber audit covers 100% of critical systems and 25% of non-critical systems (sample basis) per CSCRF §4.4; conducted by a CERT-In empanelled IS auditing organisation.";

export type AuditCoverageVerdict =
  | "Compliant"
  | "Partially compliant"
  | "Open"
  | "N/A";

/**
 * A per-function compliance verdict for the auditor's TOR coverage table.
 * Fully implemented → Compliant; nothing implemented or partial → Open; some
 * progress → Partially compliant; no in-scope standards → N/A.
 */
export function auditCoverageVerdict(
  implemented: number,
  partial: number,
  total: number,
  na = 0,
): AuditCoverageVerdict {
  const applicable = total - na;
  if (applicable <= 0) return "N/A";
  if (implemented >= applicable) return "Compliant";
  if (implemented + partial === 0) return "Open";
  return "Partially compliant";
}

/** Sections of the evidence index, in manifest order. */
export const EVIDENCE_SECTIONS = [
  "Obligation evidence",
  "VAPT engagements",
  "Cyber audits",
  "CCI filings",
  "Statutory submissions",
  "Supply-chain / SBOM",
] as const;
export type EvidenceSection = (typeof EVIDENCE_SECTIONS)[number];
