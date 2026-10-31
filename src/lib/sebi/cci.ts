/**
 * Cyber Capability Index (CCI) — SEBI CSCRF, official Annexure-K.
 *
 * Source: SEBI master CSCRF circular SEBI/HO/ITD-1/ITD_CSC_EXT/P/CIR/2024/113
 * dated August 20, 2024 — Annexure-K (pp. 163–187), "Table 27: CCI parameters
 * with corresponding measure, implementation evidence, target, and weightage",
 * and "Table 24: Rating categories of REs based on CCI".
 *
 * CCI applies to MIIs (third-party assessment, half-yearly) and Qualified REs
 * (self-assessment, yearly). The index is computed over 23 weighted parameters
 * (the weightages sum to 100%). Each parameter has a measured value (a %), a
 * target, and a weightage; the parameter's achievement (0–100, capped at its
 * target) is weighted into the 0–100 index, which maps to the official maturity
 * bands. A score ≤50 — or below the cut-off in any one domain/sub-domain — is a
 * Fail.
 *
 * The filing value must be produced from the RE's measured numerators/
 * denominators (`computeCciIndex` with per-parameter achievement). Until those
 * are entered, `computeCci` derives an INDICATIVE estimate from the assessment
 * status of each parameter's linked CSCRF standard(s).
 *
 * Pure module — no DB, no Next.
 */

import { statusScore } from "@/lib/assessment";
import type { ItemStatus } from "@/lib/assessment/types";

/* ── Official maturity bands (Annexure-K, Table 24) ────────────────────────── */

export type CciBand = {
  /** Inclusive lower bound of the band (0..100). */
  min: number;
  key: string;
  label: string;
  description: string;
};

export const CCI_BANDS: CciBand[] = [
  {
    min: 91,
    key: "exceptional",
    label: "Exceptional Cybersecurity Maturity",
    description: "Index 91–100.",
  },
  {
    min: 81,
    key: "optimal",
    label: "Optimal Cybersecurity Maturity",
    description: "Index 81–90.",
  },
  {
    min: 71,
    key: "manageable",
    label: "Manageable Cybersecurity Maturity",
    description: "Index 71–80.",
  },
  {
    min: 61,
    key: "developing",
    label: "Developing Cybersecurity Maturity",
    description: "Index 61–70.",
  },
  {
    min: 51,
    key: "bare_minimum",
    label: "Bare Minimum Cybersecurity Maturity",
    description: "Index 51–60.",
  },
  {
    min: 0,
    key: "fail",
    label: "Fail",
    description:
      "Index ≤50 — or the RE has scored below the cut-off in at least one domain/sub-domain.",
  },
];

/** Resolve the CCI maturity band for an index value (0..100), per Table 24. */
export function cciBand(index: number): CciBand {
  const clamped = Math.max(0, Math.min(100, index));
  return (
    CCI_BANDS.find((b) => clamped >= b.min) ?? CCI_BANDS[CCI_BANDS.length - 1]
  );
}

/* ── Official 23-parameter workbook (Annexure-K, Table 27) ─────────────────── */

export type CciMeasureType =
  | "Impact"
  | "Effectiveness"
  | "Implementation"
  | "Efficiency"
  | "Maturity"
  | "Non-quantifiable";

export type CciParameter = {
  sNo: number;
  measureId: string;
  /** Linked CSCRF standard code(s) (Annexure-K "Measure ID"). */
  standardCodes: string[];
  goal: string;
  measure: string;
  measureType: CciMeasureType;
  formula: string;
  /** Target value as a percentage (e.g. 100, 10, 50, 0). */
  target: number;
  /** Weightage in the index (percent). The 23 weightages sum to 100. */
  weightage: number;
};

export const CCI_PARAMETERS: CciParameter[] = [
  {
    sNo: 1,
    measureId: "Security Budget Measure",
    standardCodes: ["GV.RR.S4"],
    goal: "Provide resources necessary for information systems.",
    measure:
      "% of the org's information-system budget devoted to information security.",
    measureType: "Impact",
    formula: "(Information security budget / total IT budget) × 100",
    target: 10,
    weightage: 8,
  },
  {
    sNo: 2,
    measureId: "Vulnerability Measure",
    standardCodes: ["DE.CM.S5"],
    goal: "Ensure vulnerabilities in systems are identified and mitigated.",
    measure: "% of vulnerabilities mitigated in a specified time frame.",
    measureType: "Effectiveness",
    formula: "(Vulnerabilities mitigated / vulnerabilities identified) × 100",
    target: 100,
    weightage: 18,
  },
  {
    sNo: 3,
    measureId: "Security Training Measure",
    standardCodes: ["PR.AT.S1"],
    goal: "Ensure personnel are adequately trained for their security duties.",
    measure:
      "% of information-system security personnel trained in the past year.",
    measureType: "Implementation",
    formula:
      "(Security personnel who completed training in past year / total security personnel) × 100",
    target: 100,
    weightage: 5,
  },
  {
    sNo: 4,
    measureId: "Remote Access Control Measure",
    standardCodes: ["PR.AA.S12"],
    goal: "Restrict access to authenticated, identifiable, credible entities.",
    measure: "% of remote users logging in through MFA.",
    measureType: "Effectiveness",
    formula: "(Remote users logging through MFA / total remote users) × 100",
    target: 100,
    weightage: 2,
  },
  {
    sNo: 5,
    measureId: "Audit Record Review Measure",
    standardCodes: ["DE.CM.S1"],
    goal: "Retain/monitor audit records for analysis of abnormal activity.",
    measure: "% of critical systems integrated with SIEM.",
    measureType: "Efficiency",
    formula:
      "(Critical systems integrated with SIEM / total critical systems) × 100",
    target: 100,
    weightage: 2,
  },
  {
    sNo: 6,
    measureId: "Configuration Changes Measure",
    standardCodes: ["DE.CM.S5"],
    goal: "Maintain baseline configuration and inventories.",
    measure: "% approved & implemented configuration changes vs. baseline.",
    measureType: "Implementation",
    formula:
      "(Approved & implemented config changes in latest baseline / total config changes identified) × 100",
    target: 100,
    weightage: 2,
  },
  {
    sNo: 7,
    measureId: "Contingency Plan Testing Measure",
    standardCodes: ["RS.MA.S3"],
    goal: "Maintain & test plans for emergency response, backup and DR.",
    measure:
      "% of systems that conducted contingency-plan testing in the year.",
    measureType: "Effectiveness",
    formula:
      "(Systems with contingency-plan testing ≥ once a year / total systems in inventory) × 100",
    target: 100,
    weightage: 4,
  },
  {
    sNo: 8,
    measureId: "User Accounts Measure",
    standardCodes: ["PR.AA.S7"],
    goal: "All privileged users identified and authenticated per policy.",
    measure: "% of privileged access through PIM.",
    measureType: "Effectiveness",
    formula: "(Systems accessed through PIM / total systems) × 100",
    target: 100,
    weightage: 3,
  },
  {
    sNo: 9,
    measureId: "Incident Response Measure",
    standardCodes: ["RS.CO.S2"],
    goal: "Track, document, and report incidents to officials/authorities.",
    measure: "% of incidents reported within the required time frame.",
    measureType: "Effectiveness",
    formula: "(Incidents reported on time / total reported incidents) × 100",
    target: 100,
    weightage: 2,
  },
  {
    sNo: 10,
    measureId: "Maintenance Measure",
    standardCodes: ["PR.MA.S1"],
    goal: "Perform periodic and timely maintenance on systems.",
    measure: "% of system components undergoing maintenance per schedule.",
    measureType: "Efficiency",
    formula:
      "(Components maintained per planned schedule / total system components) × 100",
    target: 100,
    weightage: 5,
  },
  {
    sNo: 11,
    measureId: "Media Sanitization Measure",
    standardCodes: ["PR.AA.S14"],
    goal: "Sanitize or destroy media before disposal or release for reuse.",
    measure: "% of media that passes sanitization-procedure testing.",
    measureType: "Effectiveness",
    formula:
      "(Media passing sanitization testing / total media disposed or released) × 100",
    target: 100,
    weightage: 2,
  },
  {
    sNo: 12,
    measureId: "Physical Security Incidents Measure",
    standardCodes: ["PR.AA.S10"],
    goal: "Integrate physical and information security protection.",
    measure: "% of physical security incidents allowing unauthorized entry.",
    measureType: "Effectiveness",
    formula:
      "(Physical incidents allowing unauthorized entry / total physical security incidents) × 100",
    target: 0,
    weightage: 1,
  },
  {
    sNo: 13,
    measureId: "Planning Measure",
    standardCodes: ["GV.RR.S5"],
    goal: "Implement security measures for authorised access.",
    measure: "% of employees granted access only after signing C&I agreement.",
    measureType: "Implementation",
    formula:
      "(Users granted access after signing confidentiality & integrity agreement / total users granted access) × 100",
    target: 100,
    weightage: 1,
  },
  {
    sNo: 14,
    measureId: "Personnel Security Screening Measure",
    standardCodes: ["PR.AA.S10"],
    goal: "Ensure individuals in positions of responsibility are trustworthy.",
    measure: "% of individuals screened before being granted access.",
    measureType: "Implementation",
    formula:
      "(Individuals screened / total individuals with access to information & systems) × 100",
    target: 100,
    weightage: 1,
  },
  {
    sNo: 15,
    measureId: "Risk Assessment Measure",
    standardCodes: ["ID.RA.S2"],
    goal: "Periodically assess risk to IT assets and operations.",
    measure: "% of information systems & assets covered under risk assessment.",
    measureType: "Implementation",
    formula:
      "(Systems & assets covered under risk assessment / total systems & assets) × 100",
    target: 100,
    weightage: 5,
  },
  {
    sNo: 16,
    measureId: "Service Acquisition Contract Measure",
    standardCodes: ["GV.SC.S3"],
    goal: "Ensure third-party providers employ adequate security measures.",
    measure: "% of acquisition contracts that include security requirements.",
    measureType: "Implementation",
    formula:
      "(Acquisition contracts including security requirements / total acquisition contracts) × 100",
    target: 100,
    weightage: 3,
  },
  {
    sNo: 17,
    measureId: "System and Communication Protection Measure",
    standardCodes: ["PR.DS.S4"],
    goal: "Adequately protect electronic information infrastructure.",
    measure:
      "% of mobile computers/devices performing all cryptographic operations.",
    measureType: "Implementation",
    formula:
      "(Mobile computers/devices performing all crypto operations / total mobile computers/devices) × 100",
    target: 100,
    weightage: 1,
  },
  {
    sNo: 18,
    measureId: "Risk Management",
    standardCodes: ["GV.RM.S1", "GV.RM.S2"],
    goal: "Identify, analyse, evaluate, prioritise, respond to and monitor risks.",
    measure: "% of information systems & assets covered under risk management.",
    measureType: "Effectiveness",
    formula:
      "(Systems & assets covered under risk management / total systems & assets) × 100",
    target: 100,
    weightage: 8,
  },
  {
    sNo: 19,
    measureId: "Critical Assets Identified",
    standardCodes: ["ID.AM.S1", "ID.AM.S2"],
    goal: "Identify and manage assets per their importance and risk strategy.",
    measure: "% of critical systems identified among all IT systems.",
    measureType: "Implementation",
    formula:
      "(Critical systems identified by RE / total IT systems integrated with SOC) × 100",
    target: 50,
    weightage: 9,
  },
  {
    sNo: 20,
    measureId: "CSK Events",
    standardCodes: ["RS.MA.S5"],
    goal: "Mitigate threats upon external IPs (Cyber Swachhta Kendra).",
    measure: "Number of CSK reported events closed in a timely manner.",
    measureType: "Effectiveness",
    formula:
      "(CSK reported events closed in 15 days / total CSK reported events) × 100",
    target: 100,
    weightage: 4,
  },
  {
    sNo: 21,
    measureId: "Cybersecurity Policy Document",
    standardCodes: ["GV.PO.S1"],
    goal: "Develop, document, periodically update and implement policies.",
    measure:
      "Non-quantifiable — existence, approval and revision of the policy.",
    measureType: "Non-quantifiable",
    formula: "Non-quantifiable measure (qualitative).",
    target: 100,
    weightage: 4,
  },
  {
    sNo: 22,
    measureId: "SOC efficacy",
    standardCodes: [],
    goal: "How effective is the RE's SOC operationally?",
    measure: "SOC efficacy score.",
    measureType: "Effectiveness",
    formula: "As specified in SOC efficacy (Annexure-N).",
    target: 100,
    weightage: 5,
  },
  {
    sNo: 23,
    measureId: "Automated compliance with CSCRF",
    standardCodes: [],
    goal: "Develop an automated tool to submit compliance with CSCRF.",
    measure: "% of standards for which compliance is automated.",
    measureType: "Maturity",
    formula:
      "(Standards with automated compliance / total CSCRF standards) × 100",
    target: 100,
    weightage: 5,
  },
];

/** Sum of all parameter weightages — must equal 100 (official). */
export const CCI_TOTAL_WEIGHTAGE = CCI_PARAMETERS.reduce(
  (s, p) => s + p.weightage,
  0,
);

/* ── Index computation ─────────────────────────────────────────────────────── */

export type CciResult = {
  index: number; // 0..100 (rounded)
  band: CciBand;
  /** Parameters with data that fed the index. */
  scored: number;
  /** Parameters with no data (excluded from the estimate). */
  excluded: number;
  /** Sum of weightages of scored parameters (100 for a full filing). */
  weightBasis: number;
  /**
   * The Annexure-K filing value: fixed 100-point index where every unmeasured
   * parameter contributes 0. Equals `index` once all 23 parameters are scored.
   */
  filingIndex: number;
  /** True when all parameters are measured — only then is `filingIndex` real. */
  complete: boolean;
};

/** Parameter achievement (0..100): how well the measured value meets the target. */
export function parameterAchievement(
  param: CciParameter,
  measuredPercent: number,
): number {
  if (param.target === 0) {
    // Lower-is-better (e.g. physical-security incidents): 0% measured = full score.
    return measuredPercent <= 0 ? 100 : Math.max(0, 100 - measuredPercent);
  }
  return Math.max(0, Math.min(100, (measuredPercent / param.target) * 100));
}

/**
 * Official weighted CCI index from per-parameter ACHIEVEMENT scores (0..100).
 * Pass `null` for a parameter that has no data (excluded). A full filing scores
 * all 23 parameters → weightBasis 100.
 */
export function computeCciIndex(
  achievementByMeasureId: Map<string, number | null>,
): CciResult {
  let weighted = 0;
  let weightBasis = 0;
  let scored = 0;
  let excluded = 0;

  for (const p of CCI_PARAMETERS) {
    const a = achievementByMeasureId.get(p.measureId);
    if (a == null) {
      excluded++;
      continue;
    }
    weighted += Math.max(0, Math.min(100, a)) * p.weightage;
    weightBasis += p.weightage;
    scored++;
  }

  // `index` normalises over the measured weight — an indicative estimate while
  // the workbook is incomplete. `filingIndex` is the regulatory figure: fixed
  // 100-point denominator, unmeasured parameters count as 0.
  const index = weightBasis > 0 ? Math.round(weighted / weightBasis) : 0;
  const filingIndex = Math.round(weighted / 100);
  return {
    index,
    band: cciBand(index),
    scored,
    excluded,
    weightBasis,
    filingIndex,
    complete: excluded === 0 && scored === CCI_PARAMETERS.length,
  };
}

/**
 * MEASURED CCI (the real Annexure-K filing): given the org's measured value for
 * each parameter (by measureId), convert each to its achievement via
 * parameterAchievement, then weight via computeCciIndex. Parameters with no
 * measured value are excluded and the index normalised over the scored basis.
 */
export function computeCciFromMeasures(
  measuredByMeasureId: Map<string, number | null>,
): CciResult {
  const achievements = new Map<string, number | null>();
  for (const p of CCI_PARAMETERS) {
    const measured = measuredByMeasureId.get(p.measureId);
    achievements.set(
      p.measureId,
      measured == null ? null : parameterAchievement(p, measured),
    );
  }
  return computeCciIndex(achievements);
}

export type CciItem = {
  /** Bare CSCRF standard code (e.g. "PR.AA.S7"). */
  code: string;
  status: ItemStatus;
  applicable: boolean;
};

/**
 * INDICATIVE CCI: derive each parameter's achievement from the implementation
 * status of its linked CSCRF standard(s) in the assessment, then apply the
 * official Annexure-K weightages. Parameters whose standards aren't answered
 * (or that need a measured value, e.g. SOC efficacy) are excluded from the
 * estimate. The filing value must use measured numerators/denominators.
 */
export function computeCci(items: CciItem[]): CciResult {
  const achievementByCode = new Map<string, number>();
  for (const it of items) {
    const s = it.applicable ? statusScore(it.status) : null;
    if (s !== null) achievementByCode.set(it.code, s);
  }

  const byMeasure = new Map<string, number | null>();
  for (const p of CCI_PARAMETERS) {
    const vals = p.standardCodes
      .map((c) => achievementByCode.get(c))
      .filter((v): v is number => v !== undefined);
    byMeasure.set(
      p.measureId,
      vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null,
    );
  }
  return computeCciIndex(byMeasure);
}

/**
 * Simple readiness index (0..100) = average implementation score of the
 * applicable, non-N/A items. Used for indicative per-function rollups (NOT the
 * official CCI, which is the single weighted index above).
 */
export function readinessIndex(
  items: { status: ItemStatus; applicable: boolean }[],
): { index: number; scored: number; excluded: number } {
  let sum = 0;
  let scored = 0;
  let excluded = 0;
  for (const it of items) {
    const s = it.applicable ? statusScore(it.status) : null;
    if (s === null) {
      excluded++;
      continue;
    }
    sum += s;
    scored++;
  }
  return { index: scored ? Math.round(sum / scored) : 0, scored, excluded };
}
