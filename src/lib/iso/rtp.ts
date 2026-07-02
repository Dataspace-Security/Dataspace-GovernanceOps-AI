/**
 * Pure builder for the ISO/IEC 27001 clause 6.1.3 Risk Treatment Plan — turns
 * the risk register into the documented RTP an auditor expects: per-risk
 * treatment decisions (inherent → treatment → controls → residual → owner
 * acceptance), worst-inherent-first, plus a treatment/band summary. Reuses the
 * shared scoring + acceptance rollup so the figures match the risk register and
 * the Stage 2 gate. No prisma/next imports → unit-testable.
 */

import {
  riskScore,
  riskBand,
  residualScore,
  riskAcceptanceRollup,
  ISO_TREATMENTS,
  type RiskBand,
} from "./risk";

export type RtpRiskInput = {
  title: string;
  asset: string | null;
  likelihood: number;
  impact: number;
  treatment: string;
  controlCodes: string[];
  ownerRole: string | null;
  status: string;
  residualLikelihood: number | null;
  residualImpact: number | null;
  acceptedBy: string | null;
  acceptedAt: Date | null;
};

export type RtpRow = {
  title: string;
  asset: string | null;
  inherentScore: number;
  inherentBand: RiskBand;
  treatment: string;
  controlCodes: string[];
  residualScore: number | null;
  residualBand: RiskBand | null;
  ownerRole: string | null;
  status: string;
  acceptedBy: string | null;
  acceptedAt: string | null;
};

const emptyBands = (): Record<RiskBand, number> => ({
  low: 0,
  medium: 0,
  high: 0,
  critical: 0,
});

export type RtpSummary = {
  total: number;
  /** Count of risks choosing each treatment option (mitigate/accept/...). */
  byTreatment: Record<string, number>;
  /** Mitigate-risks carrying at least one control. */
  withControls: number;
  /** Mitigate-risks with no control mapped (treatment gap). */
  untreatedMitigate: number;
  /** Active (open|treated) risks — the ones a residual must be accepted for. */
  activeRisks: number;
  /** Active risks with a residual recorded. */
  residualRecorded: number;
  /** Active risks whose residual has been accepted by the owner. */
  residualAccepted: number;
  acceptancePct: number;
  inherentByBand: Record<RiskBand, number>;
  /** Residual band distribution over risks with a recorded residual. */
  residualByBand: Record<RiskBand, number>;
};

/** Normalised RTP rows, worst inherent risk first. */
export function buildRtpRows(risks: RtpRiskInput[]): RtpRow[] {
  return risks
    .map((r) => {
      const inherentScore = riskScore(r.likelihood, r.impact);
      const rs = residualScore(r.residualLikelihood, r.residualImpact);
      return {
        title: r.title,
        asset: r.asset,
        inherentScore,
        inherentBand: riskBand(inherentScore),
        treatment: r.treatment,
        controlCodes: r.controlCodes,
        residualScore: rs,
        residualBand: rs === null ? null : riskBand(rs),
        ownerRole: r.ownerRole,
        status: r.status,
        acceptedBy: r.acceptedBy,
        acceptedAt: r.acceptedAt
          ? r.acceptedAt.toISOString().slice(0, 10)
          : null,
      };
    })
    .sort((a, b) => b.inherentScore - a.inherentScore);
}

export function rtpSummary(risks: RtpRiskInput[]): RtpSummary {
  const byTreatment: Record<string, number> = {};
  for (const t of ISO_TREATMENTS) byTreatment[t] = 0;
  const inherentByBand = emptyBands();
  const residualByBand = emptyBands();
  let withControls = 0;
  let untreatedMitigate = 0;
  for (const r of risks) {
    byTreatment[r.treatment] = (byTreatment[r.treatment] ?? 0) + 1;
    inherentByBand[riskBand(riskScore(r.likelihood, r.impact))]++;
    const rs = residualScore(r.residualLikelihood, r.residualImpact);
    if (rs !== null) residualByBand[riskBand(rs)]++;
    if (r.treatment === "mitigate") {
      if (r.controlCodes.length > 0) withControls++;
      else untreatedMitigate++;
    }
  }
  const acc = riskAcceptanceRollup(risks);
  return {
    total: risks.length,
    byTreatment,
    withControls,
    untreatedMitigate,
    activeRisks: acc.active,
    residualRecorded: acc.residualRecorded,
    residualAccepted: acc.accepted,
    acceptancePct: acc.acceptancePct,
    inherentByBand,
    residualByBand,
  };
}
