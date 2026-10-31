// Pure ISO risk lib (no DB/auth imports) — likelihood × impact rating + risk
// treatment coverage. Unit-testable in isolation.

export const ISO_TREATMENTS = [
  "mitigate",
  "accept",
  "transfer",
  "avoid",
] as const;
export type IsoTreatment = (typeof ISO_TREATMENTS)[number];

export const ISO_RISK_STATUSES = [
  "open",
  "treated",
  "accepted",
  "closed",
] as const;
export type IsoRiskStatus = (typeof ISO_RISK_STATUSES)[number];

export type RiskBand = "low" | "medium" | "high" | "critical";

/** Inherent risk score = likelihood × impact, each clamped to 1..5 (1..25). */
export function riskScore(likelihood: number, impact: number): number {
  const l = Math.max(1, Math.min(5, Math.round(likelihood)));
  const i = Math.max(1, Math.min(5, Math.round(impact)));
  return l * i;
}

/** Band the 1..25 score: ≤4 low · ≤9 medium · ≤15 high · else critical. */
export function riskBand(score: number): RiskBand {
  if (score <= 4) return "low";
  if (score <= 9) return "medium";
  if (score <= 15) return "high";
  return "critical";
}

export type RiskLite = {
  likelihood: number;
  impact: number;
  treatment: string;
  controlCodes: string[];
  status: string;
};

export type RiskRollup = {
  total: number;
  open: number;
  /** Open mitigate-risks that have at least one Annex A control selected. */
  treatedWithControls: number;
  /** Open mitigate-risks with NO control selected (a treatment gap). */
  untreated: number;
  byBand: Record<RiskBand, number>;
  /** % of open mitigate-risks that have controls selected (0..100). */
  coveragePct: number | null;
};

export function riskRollup(risks: RiskLite[]): RiskRollup {
  const byBand: Record<RiskBand, number> = {
    low: 0,
    medium: 0,
    high: 0,
    critical: 0,
  };
  let open = 0;
  let mitigateOpen = 0;
  let treatedWithControls = 0;
  for (const r of risks) {
    byBand[riskBand(riskScore(r.likelihood, r.impact))]++;
    const isOpen = r.status === "open" || r.status === "treated";
    if (isOpen) open++;
    if (isOpen && r.treatment === "mitigate") {
      mitigateOpen++;
      if (r.controlCodes.length > 0) treatedWithControls++;
    }
  }
  const untreated = mitigateOpen - treatedWithControls;
  // null (not 100) when there is nothing to treat: "100% coverage" of zero
  // risks reads as done on an empty register.
  const coveragePct =
    mitigateOpen === 0
      ? null
      : Math.round((treatedWithControls / mitigateOpen) * 100);
  return {
    total: risks.length,
    open,
    treatedWithControls,
    untreated,
    byBand,
    coveragePct,
  };
}

// ── Residual risk + risk-owner acceptance (clause 6.1.2 / 6.1.3 f / 8.3) ────

/** Residual risk score after treatment — null until both values are recorded. */
export function residualScore(
  residualLikelihood: number | null | undefined,
  residualImpact: number | null | undefined,
): number | null {
  if (residualLikelihood == null || residualImpact == null) return null;
  return riskScore(residualLikelihood, residualImpact);
}

export type RiskAcceptanceLite = {
  status: string;
  residualLikelihood: number | null;
  residualImpact: number | null;
  acceptedBy: string | null;
};

export type RiskAcceptanceRollup = {
  /** Active (open|treated) risks — the ones a risk owner must accept. */
  active: number;
  /** Active risks with a residual score recorded. */
  residualRecorded: number;
  /** Active risks whose residual has been formally accepted. */
  accepted: number;
  /** Active risks not yet accepted (the gap before Stage 2). */
  needsAcceptance: number;
  /** % of active risks accepted (100 when there are no active risks). */
  acceptancePct: number;
};

const isActiveRisk = (status: string) =>
  status === "open" || status === "treated";

export function riskAcceptanceRollup(
  risks: RiskAcceptanceLite[],
): RiskAcceptanceRollup {
  let active = 0;
  let residualRecorded = 0;
  let accepted = 0;
  for (const r of risks) {
    if (!isActiveRisk(r.status)) continue;
    active++;
    const residualSet =
      r.residualLikelihood != null && r.residualImpact != null;
    if (residualSet) residualRecorded++;
    // Acceptance only counts when the residual has actually been quantified —
    // accepting an unrecorded residual (clause 6.1.3 f / 8.3) is meaningless,
    // so it must not satisfy the Stage 2 gate.
    if (residualSet && (r.acceptedBy ?? "").trim()) accepted++;
  }
  return {
    active,
    residualRecorded,
    accepted,
    needsAcceptance: active - accepted,
    acceptancePct: active === 0 ? 100 : Math.round((accepted / active) * 100),
  };
}
