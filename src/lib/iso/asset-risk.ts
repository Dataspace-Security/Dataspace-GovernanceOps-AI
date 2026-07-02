/**
 * Pure asset-driven risk identification (ISO/IEC 27005 method): for each asset
 * in the inventory, derive candidate information-security risks from a threat
 * catalog keyed by asset type, scoring impact from the asset's classification.
 * The deterministic candidates are always available (no AI key required); the
 * AI layer (lib/iso/ai.ts draftAssetRisks) only refines the prose. The user
 * reviews and accepts candidates into the risk register — nothing is created
 * automatically. No prisma/next imports → unit-testable.
 */

import { ISO_27001_ANNEX_A } from "./catalog";
import { riskScore, riskBand, type RiskBand } from "./risk";

const VALID_CODES = new Set(ISO_27001_ANNEX_A.map((c) => c.code));

/** Confidentiality-impact baseline from the 5.12 classification. */
const CLASS_IMPACT: Record<string, number> = {
  public: 2,
  internal: 3,
  confidential: 4,
  restricted: 5,
};

type ThreatTemplate = {
  key: string;
  /** `{name}` is replaced with the asset name. */
  title: string;
  controls: string[];
  likelihood: number;
  /** Fixed impact, OR "classification" to derive from the asset's sensitivity. */
  impact: number | "classification";
  rationale: string;
};

/** Threat catalog by asset type. Codes are validated against the catalog. */
const THREATS_BY_TYPE: Record<string, ThreatTemplate[]> = {
  information: [
    {
      key: "disclosure",
      title: "Unauthorised disclosure of {name}",
      controls: ["A.5.12", "A.5.13", "A.8.12", "A.8.24", "A.8.3"],
      likelihood: 3,
      impact: "classification",
      rationale:
        "Information assets can be exposed to unauthorised parties; impact scales with the data's classification.",
    },
    {
      key: "loss",
      title: "Loss or corruption of {name}",
      controls: ["A.8.13", "A.8.24"],
      likelihood: 2,
      impact: "classification",
      rationale:
        "Accidental loss or corruption threatens the integrity and availability of the information.",
    },
  ],
  software: [
    {
      key: "vuln",
      title: "Exploitation of a vulnerability in {name}",
      controls: ["A.8.8", "A.8.25", "A.8.28", "A.8.29"],
      likelihood: 3,
      impact: 4,
      rationale:
        "Unpatched or insecure software is a common attack vector; secure development and vulnerability management treat it.",
    },
    {
      key: "change",
      title: "Unauthorised or untested change to {name}",
      controls: ["A.8.9", "A.8.32"],
      likelihood: 2,
      impact: 3,
      rationale:
        "Uncontrolled changes can introduce weaknesses; configuration and change management reduce the risk.",
    },
  ],
  hardware: [
    {
      key: "theft",
      title: "Theft or loss of {name}",
      controls: ["A.7.9", "A.7.10", "A.8.1"],
      likelihood: 2,
      impact: "classification",
      rationale:
        "Portable and off-premises hardware can be lost or stolen, exposing the data it holds.",
    },
    {
      key: "failure",
      title: "Failure of {name}",
      controls: ["A.7.11", "A.8.14", "A.8.13"],
      likelihood: 2,
      impact: 3,
      rationale:
        "Hardware failure threatens availability; redundancy, utilities and backups treat it.",
    },
  ],
  service: [
    {
      key: "outage",
      title: "Outage or unavailability of {name}",
      controls: ["A.5.29", "A.5.30", "A.8.14"],
      likelihood: 3,
      impact: 4,
      rationale:
        "Service disruption affects business operations; continuity planning and redundancy treat it.",
    },
    {
      key: "supplier",
      title: "Supplier or supply-chain compromise affecting {name}",
      controls: ["A.5.19", "A.5.21", "A.5.22", "A.5.23"],
      likelihood: 2,
      impact: 4,
      rationale:
        "Third-party services extend the attack surface; supplier and ICT supply-chain controls treat it.",
    },
  ],
  people: [
    {
      key: "human",
      title: "Social engineering or human error involving {name}",
      controls: ["A.6.3", "A.5.4", "A.8.2"],
      likelihood: 3,
      impact: 3,
      rationale:
        "People are targeted by phishing and make mistakes; awareness training and least privilege treat it.",
    },
  ],
  facility: [
    {
      key: "physical",
      title: "Physical or environmental damage to {name}",
      controls: ["A.7.1", "A.7.2", "A.7.5", "A.7.8"],
      likelihood: 2,
      impact: 3,
      rationale:
        "Premises face physical and environmental threats; perimeter, entry and siting controls treat them.",
    },
  ],
};

export type AssetForRisk = {
  name: string;
  assetType: string;
  classification: string;
};

export type RiskCandidate = {
  assetName: string;
  assetType: string;
  title: string;
  likelihood: number;
  impact: number;
  treatment: "mitigate";
  controlCodes: string[];
  rationale: string;
  /** Derived helpers for the UI (not persisted). */
  score: number;
  band: RiskBand;
};

const clamp = (n: number) => Math.max(1, Math.min(5, n));

/**
 * Candidate risks for the given assets, in inventory order, highest-scoring
 * first within each asset. Only catalog-valid control codes are included.
 */
export function assetRiskCandidates(assets: AssetForRisk[]): RiskCandidate[] {
  const out: RiskCandidate[] = [];
  for (const a of assets) {
    const templates =
      THREATS_BY_TYPE[a.assetType] ?? THREATS_BY_TYPE.information;
    const classImpact = CLASS_IMPACT[a.classification] ?? 3;
    const candidates: RiskCandidate[] = [];
    for (const t of templates) {
      const impact = clamp(
        t.impact === "classification" ? classImpact : t.impact,
      );
      const likelihood = clamp(t.likelihood);
      const score = riskScore(likelihood, impact);
      candidates.push({
        assetName: a.name,
        assetType: a.assetType,
        title: t.title.replace("{name}", a.name),
        likelihood,
        impact,
        treatment: "mitigate",
        controlCodes: t.controls.filter((c) => VALID_CODES.has(c)),
        rationale: t.rationale,
        score,
        band: riskBand(score),
      });
    }
    candidates.sort((x, y) => y.score - x.score);
    out.push(...candidates);
  }
  return out;
}
