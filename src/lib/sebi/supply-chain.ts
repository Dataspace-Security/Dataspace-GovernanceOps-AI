/**
 * SEBI CSCRF Supply-chain / SBOM register + SOC efficacy cadence (Phase 3,
 * SEBI-P3.5). Transcribed from the master circular (20 Aug 2024):
 *   - §1.6 GV.SC (Cybersecurity Supply Chain Risk Management) and GV.SC.S5:
 *     an SBOM "shall be obtained for all new software procurements of core and
 *     critical activities" (existing critical systems within 6 months of CSCRF
 *     issuance); concentration risk on outsourced agencies shall be assessed.
 *   - The official SBOM contents (GV.SC.S5, list a–i).
 *   - SOC functional efficacy (Annexure-N): MIIs and Qualified REs measure it
 *     half-yearly; the rest yearly.
 *
 * Pure module — no DB, no Next.
 */

import type { SebiReCategory } from "./profile";
import type { Cadence } from "./obligations";

export type SupplyChainKind = "vendor" | "software";

export const SUPPLY_CHAIN_KIND_LABEL: Record<SupplyChainKind, string> = {
  vendor: "Third-party service provider",
  software: "Software / SaaS product",
};

/** Official SBOM contents (GV.SC.S5, list a–i). */
export const SBOM_CONTENT_FIELDS: string[] = [
  "License information",
  "Name of the supplier",
  "All primary components with their transitive dependencies and relationships",
  "Encryption used",
  "Cryptographic hash of the components",
  "Frequency of updates",
  "Known unknown (where the SBOM omits a full dependency graph)",
  "Access control",
  "Methods for accommodating occasional incidental errors",
];

/**
 * SOC functional-efficacy cadence (Annexure-N): MIIs and Qualified REs measure
 * half-yearly; every other RE category measures yearly.
 */
export function socEfficacyCadence(category: SebiReCategory): Cadence {
  return category === "mii" || category === "qualified"
    ? "half_yearly"
    : "annual";
}

export type SupplyChainEntryInput = {
  critical: boolean;
  sbomObtained: boolean;
  concentrationRisk: boolean;
};

export type SupplyChainSummary = {
  total: number;
  critical: number;
  /** Critical entries with an SBOM obtained. */
  sbomCovered: number;
  /** SBOM coverage of CRITICAL entries, 0..100 (GV.SC.S5 target: 100%). */
  sbomCoveragePct: number;
  concentrationRisk: number;
};

export function summarizeSupplyChain(
  rows: SupplyChainEntryInput[],
): SupplyChainSummary {
  let critical = 0;
  let sbomCovered = 0;
  let concentrationRisk = 0;
  for (const r of rows) {
    if (r.critical) {
      critical++;
      if (r.sbomObtained) sbomCovered++;
    }
    if (r.concentrationRisk) concentrationRisk++;
  }
  return {
    total: rows.length,
    critical,
    sbomCovered,
    sbomCoveragePct:
      critical === 0 ? 100 : Math.round((sbomCovered / critical) * 100),
    concentrationRisk,
  };
}
