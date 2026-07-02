/**
 * DPIA risk scoring (Sprint 36). Pure, deterministic — the source of truth for
 * the residual-risk chips and the hub attention signal. Likelihood and severity
 * are 1–5; their product (1–25) maps to four bands.
 */

export type RiskBand = "low" | "medium" | "high" | "severe";

export type RiskInput = {
  likelihood: number;
  severity: number;
  mitigated?: boolean;
};

const clamp = (n: number) => Math.min(5, Math.max(1, Math.round(n || 1)));

/** Pure: likelihood × severity, each clamped to 1–5 → 1–25. */
export function riskScore(likelihood: number, severity: number): number {
  return clamp(likelihood) * clamp(severity);
}

/** Pure: map a 1–25 score to a band. */
export function riskBand(score: number): RiskBand {
  if (score <= 4) return "low";
  if (score <= 9) return "medium";
  if (score <= 16) return "high";
  return "severe";
}

const ORDER: Record<RiskBand, number> = {
  low: 0,
  medium: 1,
  high: 2,
  severe: 3,
};

/** Pure: the worst band across the given risk rows; "low" when none. */
export function worstBand(bands: RiskBand[]): RiskBand {
  return bands.reduce<RiskBand>(
    (worst, b) => (ORDER[b] > ORDER[worst] ? b : worst),
    "low",
  );
}

/**
 * Pure: residual risk across a DPIA's risk rows. A mitigated row drops one band
 * (it never goes below "low"); the result is the worst residual band.
 */
export function dpiaResidualRisk(risks: RiskInput[]): RiskBand {
  if (risks.length === 0) return "low";
  const bands = risks.map((r) => {
    const base = ORDER[riskBand(riskScore(r.likelihood, r.severity))];
    const adjusted = r.mitigated ? Math.max(0, base - 1) : base;
    return (Object.keys(ORDER) as RiskBand[]).find(
      (k) => ORDER[k] === adjusted,
    )!;
  });
  return worstBand(bands);
}

export type DpiaSummaryInput = {
  inherentLikelihood: number;
  inherentSeverity: number;
};

export type DpiaSummary = {
  inherentBand: RiskBand;
  residualBand: RiskBand;
  openRisks: number;
};

/** Pure: headline bands + count of un-mitigated risks for a DPIA. */
export function summarizeDpia(
  dpia: DpiaSummaryInput,
  risks: RiskInput[],
): DpiaSummary {
  const inherentBand = riskBand(
    riskScore(dpia.inherentLikelihood, dpia.inherentSeverity),
  );
  return {
    inherentBand,
    residualBand: dpiaResidualRisk(risks),
    openRisks: risks.filter((r) => !r.mitigated).length,
  };
}
