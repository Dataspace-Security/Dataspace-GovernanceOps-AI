/**
 * SEBI CSCRF CCI Filing Lifecycle (Phase 3, SEBI-P3.4).
 *
 * Tracks each Cyber Capability Index filing cycle. Transcribed from the master
 * circular (SEBI/HO/ITD-1/ITD_CSC_EXT/P/CIR/2024/113, 20 Aug 2024) + Annexure-K:
 * the CCI applies ONLY to MIIs and Qualified REs, and the method/cadence differ:
 *   - MIIs: third-party assessment, half-yearly.
 *   - Qualified REs: self-assessment, yearly.
 * The maturity band comes from the shared Annexure-K Table-24 logic (cci.ts).
 *
 * Pure module — no DB, no Next. `now` is always injected for testability.
 */

import type { SebiReCategory } from "./profile";
import type { Cadence } from "./obligations";
import { cciBand } from "./cci";

export { cciBand } from "./cci";

export type CciFilingMethod = "third_party" | "self";

export type CciFilingStatus =
  | "planned"
  | "assessed"
  | "it_committee_approved"
  | "submitted";

export const CCI_FILING_STATUS_ORDER: CciFilingStatus[] = [
  "planned",
  "assessed",
  "it_committee_approved",
  "submitted",
];

export const CCI_FILING_STATUS_LABEL: Record<CciFilingStatus, string> = {
  planned: "Planned",
  assessed: "Assessed",
  it_committee_approved: "IT Committee approved",
  submitted: "Submitted",
};

export const CCI_FILING_METHOD_LABEL: Record<CciFilingMethod, string> = {
  third_party: "Third-party assessment",
  self: "Self-assessment",
};

export type CciFilingProfile = {
  /** Whether the CCI applies to this RE category at all. */
  applies: boolean;
  method: CciFilingMethod;
  cadence: Cadence;
};

/**
 * The CCI filing method + cadence for an RE category. CCI applies only to MIIs
 * (third-party, half-yearly) and Qualified REs (self, yearly); for every other
 * category it does not apply.
 */
export function cciFilingProfile(category: SebiReCategory): CciFilingProfile {
  if (category === "mii") {
    return { applies: true, method: "third_party", cadence: "half_yearly" };
  }
  if (category === "qualified") {
    return { applies: true, method: "self", cadence: "annual" };
  }
  return { applies: false, method: "self", cadence: "annual" };
}

/** Band key for a computed index (0..100), or null when no index is recorded. */
export function bandKeyForIndex(index: number | null): string | null {
  return index === null ? null : cciBand(index).key;
}

export type CciFilingSummary = {
  total: number;
  submitted: number;
  inProgress: number; // not yet submitted
  latestIndex: number | null; // most recent recorded index
};

/**
 * Roll up CCI filings. `rows` are assumed newest-first; the latest recorded
 * index (across any filing that has one) is surfaced for the KPI.
 */
export function summarizeCciFilings(
  rows: { status: CciFilingStatus; indexValue: number | null }[],
): CciFilingSummary {
  const s: CciFilingSummary = {
    total: rows.length,
    submitted: 0,
    inProgress: 0,
    latestIndex: null,
  };
  for (const r of rows) {
    if (r.status === "submitted") s.submitted++;
    else s.inProgress++;
    if (s.latestIndex === null && r.indexValue !== null) {
      s.latestIndex = r.indexValue;
    }
  }
  return s;
}
