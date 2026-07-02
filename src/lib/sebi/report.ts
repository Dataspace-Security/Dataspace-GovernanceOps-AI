/**
 * SEBI CSCRF report builders (Phase 4, SEBI-P4.1) — pure row generators for the
 * SEBI-format CCI report (Annexure-K) and the compliance-status report. Kept
 * pure (no DB/Next) so the row shapes are unit-testable; the route assembles
 * them into CSV and streams the download.
 */

import { CCI_PARAMETERS, CCI_TOTAL_WEIGHTAGE } from "./cci";

/**
 * The official Annexure-K CCI parameter table (23 rows). This is the SEBI
 * measurement framework an RE reports its index against — S.No, measure,
 * linked CSCRF standards, goal, type, target and weightage.
 */
export function cciParameterRows(): (string | number)[][] {
  return CCI_PARAMETERS.map((p) => [
    p.sNo,
    p.measureId,
    p.standardCodes.join("; "),
    p.goal,
    p.measureType,
    p.target,
    p.weightage,
  ]);
}

export const CCI_PARAMETER_HEADER = [
  "S.No",
  "Measure",
  "CSCRF standards",
  "Goal",
  "Type",
  "Target",
  "Weightage",
];

/** Total weightage of the CCI parameter set (100 for the official framework). */
export const CCI_REPORT_TOTAL_WEIGHTAGE = CCI_TOTAL_WEIGHTAGE;

export type CompliancePosture = {
  vapt: { total: number; open: number; overdue: number; openCritical: number };
  cyberAudit: { total: number; open: number; overdue: number };
  cci: { latestIndex: number | null; band: string | null };
  submissions: { pending: number; overdue: number };
  supplyChain: { sbomCoveragePct: number; concentrationRisk: number };
};

/**
 * Compliance-status rows: a one-line-per-area posture across the operational
 * SEBI registers (VAPT, cyber audit, CCI filings, submissions, supply chain).
 * Pure — values come from each register's own summarizer.
 */
export function compliancePostureRows(p: CompliancePosture): string[][] {
  return [
    [
      "VAPT engagements",
      String(p.vapt.total),
      `${p.vapt.open} open · ${p.vapt.overdue} overdue · ${p.vapt.openCritical} open critical`,
    ],
    [
      "Cyber audits",
      String(p.cyberAudit.total),
      `${p.cyberAudit.open} open · ${p.cyberAudit.overdue} overdue`,
    ],
    [
      "Cyber Capability Index",
      p.cci.latestIndex !== null ? String(p.cci.latestIndex) : "—",
      p.cci.band ?? "Not filed",
    ],
    [
      "Statutory submissions",
      String(p.submissions.pending + p.submissions.overdue),
      `${p.submissions.overdue} overdue · ${p.submissions.pending} pending`,
    ],
    [
      "Supply-chain / SBOM",
      `${p.supplyChain.sbomCoveragePct}% critical SBOM coverage`,
      `${p.supplyChain.concentrationRisk} concentration-risk supplier(s)`,
    ],
  ];
}

export const COMPLIANCE_POSTURE_HEADER = ["Area", "Metric", "Detail"];

// ── Board / audit-committee cyber-resilience report (SEBI-P4.2) ───────
// A governance-altitude summary an RE places before its Board / IT Committee /
// audit committee: cyber-resilience maturity (CCI) + readiness, plus an
// "attention required" list distilled from the operational registers.

export type BoardReportInput = {
  entityName: string;
  categoryLabel: string;
  generatedAt: string;
  cciIndex: number | null;
  cciBand: string | null;
  readiness: number | null;
};

export function boardHeadlineRows(i: BoardReportInput): string[][] {
  return [
    ["Regulated entity", i.entityName],
    ["RE category", i.categoryLabel],
    ["Cyber Capability Index", i.cciIndex !== null ? String(i.cciIndex) : "—"],
    ["Cyber-resilience maturity", i.cciBand ?? "Not assessed"],
    [
      "Overall CSCRF readiness (%)",
      i.readiness !== null ? String(i.readiness) : "—",
    ],
    ["Report generated", i.generatedAt],
  ];
}

export type BoardAttention = {
  obligationsOverdue: number;
  vaptOpenCritical: number;
  cyberAuditsOpen: number;
  submissionsOverdue: number;
  concentrationRisk: number;
  openIncidents: number;
};

/**
 * "Attention required" rows for the board: each item shows its count and a
 * plain OK / Action-required flag. Pure — counts come from the registers.
 */
export function boardAttentionRows(a: BoardAttention): string[][] {
  const row = (item: string, count: number): string[] => [
    item,
    String(count),
    count > 0 ? "Action required" : "OK",
  ];
  return [
    row("Statutory obligations overdue", a.obligationsOverdue),
    row("Open CRITICAL VAPT vulnerabilities", a.vaptOpenCritical),
    row("Cyber audits not yet closed", a.cyberAuditsOpen),
    row("Statutory submissions overdue", a.submissionsOverdue),
    row("Concentration-risk suppliers", a.concentrationRisk),
    row("Unresolved cyber incidents", a.openIncidents),
  ];
}

export const BOARD_ATTENTION_HEADER = ["Item", "Count", "Status"];

/** Count of board "attention required" items (any with a non-zero count). */
export function boardAttentionCount(a: BoardAttention): number {
  return Object.values(a).filter((n) => n > 0).length;
}
