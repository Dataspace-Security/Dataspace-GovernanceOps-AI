/**
 * SEBI CSCRF SOC functional-efficacy reviews (Phase 6, SEBI-P6.4). Transcribed
 * from the master circular: REs measure the functional efficacy of their SOC
 * using the quantifiable Annexure-N method — MIIs and Qualified REs half-yearly,
 * the rest yearly (cadence lives in lib/sebi/supply-chain → socEfficacyCadence).
 *
 * Pure module — no DB, no Next.
 */

export { socEfficacyCadence } from "./supply-chain";

export type SocType = "in_house" | "market" | "hybrid";

export const SOC_TYPE_LABEL: Record<SocType, string> = {
  in_house: "In-house SOC",
  market: "Market SOC",
  hybrid: "Hybrid SOC",
};

export type SocReviewStatus = "planned" | "reviewed" | "submitted";

export const SOC_REVIEW_STATUS_ORDER: SocReviewStatus[] = [
  "planned",
  "reviewed",
  "submitted",
];

export const SOC_REVIEW_STATUS_LABEL: Record<SocReviewStatus, string> = {
  planned: "Planned",
  reviewed: "Reviewed",
  submitted: "Submitted",
};

export type SocReviewSummary = {
  total: number;
  submitted: number;
  inProgress: number; // not yet submitted
  latestEfficacy: number | null; // most recent recorded efficacy
};

/** Roll up SOC reviews (rows assumed newest-first for the latest-efficacy pick). */
export function summarizeSocReviews(
  rows: { status: SocReviewStatus; efficacyPercent: number | null }[],
): SocReviewSummary {
  const s: SocReviewSummary = {
    total: rows.length,
    submitted: 0,
    inProgress: 0,
    latestEfficacy: null,
  };
  for (const r of rows) {
    if (r.status === "submitted") s.submitted++;
    else s.inProgress++;
    if (s.latestEfficacy === null && r.efficacyPercent !== null) {
      s.latestEfficacy = r.efficacyPercent;
    }
  }
  return s;
}
