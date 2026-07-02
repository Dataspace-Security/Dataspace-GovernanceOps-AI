import type { DpaState } from "@/lib/processor/dpa";

/**
 * Franchise Trust Score (EN-6) — a 0..100 composite that lets HQ review franchise
 * processors worst-first instead of reading every row. Mirrors the program-level
 * `trustScore` blend (clamped weighted sum) and is pure + deterministic for tests.
 *
 * Weights: DPA 40% · attestation freshness 35% · evidence 20% · open-issue penalty 5%.
 * A HIGH band = a high score = healthy (low risk); LOW = needs review.
 */

export type AttestationFreshness = "fresh" | "stale" | "missing";
export type FranchiseBand = "high" | "med" | "low";

export type FranchiseTrustInputs = {
  /** Derived DPA health from `dpaStatus()`. */
  dpa: DpaState;
  /** Freshness of the latest self-attestation. */
  attestation: AttestationFreshness;
  /** 0..100 — share of attested items carrying evidence. */
  evidenceCoverage: number;
  /** Count of open issues, e.g. a rejected attestation. (Overdue/stale is
   *  already reflected via the `attestation` freshness input.) */
  openIssues: number;
};

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

const DPA_SCORE: Record<DpaState, number> = {
  active: 100,
  expiring_soon: 60,
  expired: 20,
  missing: 0,
};

const ATTESTATION_SCORE: Record<AttestationFreshness, number> = {
  fresh: 100,
  stale: 50,
  missing: 0,
};

/** Weighted 0..100 composite. */
export function franchiseTrustScore(i: FranchiseTrustInputs): number {
  const dpa = DPA_SCORE[i.dpa] ?? 0;
  const attestation = ATTESTATION_SCORE[i.attestation] ?? 0;
  const evidence = clamp(i.evidenceCoverage);
  // Each open issue costs 25 points off the issue sub-score (floored at 0).
  const issues = clamp(100 - Math.max(0, i.openIssues) * 25);
  return clamp(0.4 * dpa + 0.35 * attestation + 0.2 * evidence + 0.05 * issues);
}

/** Band by score tier (high = healthy). */
export function franchiseBand(score: number): FranchiseBand {
  if (score >= 80) return "high";
  if (score >= 50) return "med";
  return "low";
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Derive attestation freshness from the latest attestation record. Missing if
 * none/never submitted; stale if rejected, past its due date, or older than the
 * review window; otherwise fresh.
 */
export function attestationFreshness(
  latest: {
    status: string;
    submittedAt: Date | null;
    dueAt: Date | null;
  } | null,
  now: Date,
  windowDays = 365,
): AttestationFreshness {
  if (!latest || !latest.submittedAt) return "missing";
  if (latest.status === "rejected") return "stale";
  const overWindow =
    now.getTime() - latest.submittedAt.getTime() > windowDays * DAY_MS;
  const pastDue = latest.dueAt ? latest.dueAt.getTime() < now.getTime() : false;
  if (overWindow || pastDue) return "stale";
  return "fresh";
}
