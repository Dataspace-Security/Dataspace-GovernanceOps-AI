import type { EvidenceDraft } from "./registry";

export type { EvidenceDraft } from "./registry";

/**
 * API-14 (docs/review/2026-11-22): connector sync used to fall back to a
 * provider's synthesised "mock" evidence whenever a live pull missed, writing
 * fabricated Evidence rows into real assessments and raising the readiness
 * score — in production, with no guard. This module centralises the decision
 * of *where the evidence for a sync comes from*, so it is unit-testable and
 * the "never simulate in production" rule lives in exactly one place.
 *
 * - Explicit manual CSV drafts always win (the user uploaded them).
 * - A successful live pull wins next.
 * - Simulated (synthesised) evidence is used ONLY when explicitly enabled
 *   for a non-production build; in production it is never used.
 * - Otherwise there is no source: the sync records an error and writes
 *   nothing (a compliance product must not invent evidence).
 */

/** True when synthesised mock evidence may be used at all. */
export function simulatedEvidenceAllowed(env: NodeJS.ProcessEnv): boolean {
  // A compliance product must never record evidence that was not collected:
  // in production the synthetic fallback is hard-disabled, full stop.
  if (env.NODE_ENV === "production") return false;
  // Outside production it is still off unless the operator explicitly opts
  // in (e.g. a demo / e2e database) with CONNECTOR_MOCK=1.
  return env.CONNECTOR_MOCK === "1";
}

export type EvidenceSource =
  | { kind: "drafts"; drafts: EvidenceDraft[]; simulated: false }
  | { kind: "live"; drafts: EvidenceDraft[]; simulated: false }
  | { kind: "simulated"; drafts: EvidenceDraft[]; simulated: true }
  | { kind: "unavailable" };

/**
 * Choose the evidence source for a connector sync.
 *
 * @param drafts     manual CSV drafts, if the caller supplied them (import).
 * @param live       result of a live pull: the drafts, `[]` when a live pull
 *                   succeeded but found nothing, or `null` when it failed /
 *                   the connector is not genuinely connected.
 * @param providerMockEvidence the provider's synthesised fallback rows.
 * @param simulatedAllowed     simulatedEvidenceAllowed(process.env).
 */
export function chooseEvidenceSource(args: {
  drafts: EvidenceDraft[] | undefined;
  live: EvidenceDraft[] | null;
  providerMockEvidence: EvidenceDraft[];
  simulatedAllowed: boolean;
}): EvidenceSource {
  const {
    drafts,
    live,
    providerMockEvidence,
    simulatedAllowed,
  } = args;

  // Explicit manual import: always honoured (even an empty draft set is a
  // deliberate "nothing to add", not a failure).
  if (drafts) return { kind: "drafts", drafts, simulated: false };

  // A live pull that succeeded (even with zero rows) is real: use it.
  if (live) return { kind: "live", drafts: live, simulated: false };

  // Live unavailable (not connected / no token / fetch failed) — fall back to
  // synthesised evidence ONLY when explicitly permitted for a non-prod build.
  if (simulatedAllowed && providerMockEvidence.length > 0) {
    return {
      kind: "simulated",
      drafts: providerMockEvidence,
      simulated: true,
    };
  }

  // Nothing real and simulation disabled: the sync has no source.
  return { kind: "unavailable" };
}
