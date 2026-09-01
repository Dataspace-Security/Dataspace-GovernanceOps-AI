// Pure governance helpers (no DB, no AI): vendor risk rating, privacy maturity
// model, domain scoring, RoPA seeding, and risk heat-map derivation.

export type RiskRating = "high" | "med" | "low";
export type MaturityLevel =
  "L1_ad_hoc" | "L2_developing" | "L3_managed" | "L4_measured" | "L5_optimized";

// ── Vendor risk ──────────────────────────────────────────────
export type VendorFacts = {
  processesPII: boolean;
  dpaSigned: boolean;
  securityAssessed: boolean;
  dataLocation?: string | null;
};

/** Deterministic vendor risk rating from its DPA / security / location facts. */
export function vendorRisk(v: VendorFacts): RiskRating {
  if (!v.processesPII) return "low";
  let score = 0;
  if (!v.dpaSigned) score += 2; // no processing contract → s.8(2) gap
  if (!v.securityAssessed) score += 2;
  const loc = (v.dataLocation ?? "").toLowerCase();
  const offshore = loc && !/(india|in|domestic|on[- ]?prem)/.test(loc);
  if (offshore) score += 1;
  if (score >= 3) return "high";
  if (score >= 1) return "med";
  return "low";
}

// ── Maturity model ───────────────────────────────────────────
export function maturityFromScore(score: number): MaturityLevel {
  if (score < 20) return "L1_ad_hoc";
  if (score < 40) return "L2_developing";
  if (score < 60) return "L3_managed";
  if (score < 80) return "L4_measured";
  return "L5_optimized";
}

export const MATURITY_INDEX: Record<MaturityLevel, number> = {
  L1_ad_hoc: 1,
  L2_developing: 2,
  L3_managed: 3,
  L4_measured: 4,
  L5_optimized: 5,
};

export type Dimension = { name: string; score: number; level: MaturityLevel };

export type MaturityModel = {
  currentLevel: MaturityLevel;
  targetLevel: MaturityLevel;
  byDimension: Dimension[];
  estimatedEffortMonths: number;
};

/**
 * Build the privacy maturity model from per-category scores (0..100). Current
 * level from the overall score; target one level up (capped L5); effort scales
 * with the gap to target.
 */
export function computeMaturity(
  overall: number,
  categories: { category: string; score: number }[],
): MaturityModel {
  const current = maturityFromScore(overall);
  const curIdx = MATURITY_INDEX[current];
  const targetIdx = Math.min(5, curIdx + 1);
  const target = (Object.keys(MATURITY_INDEX) as MaturityLevel[]).find(
    (k) => MATURITY_INDEX[k] === targetIdx,
  )!;
  const byDimension = categories.map((c) => ({
    name: c.category,
    score: c.score,
    level: maturityFromScore(c.score),
  }));
  // ~2 months per maturity level of gap, distributed across weak dimensions.
  const weak = byDimension.filter((d) => MATURITY_INDEX[d.level] < targetIdx);
  const estimatedEffortMonths = Math.max(1, Math.round(weak.length * 1.5));
  return {
    currentLevel: current,
    targetLevel: target,
    byDimension,
    estimatedEffortMonths,
  };
}

// ── Domain scoring (consent / rights / breach) ───────────────
/** responses: questionId → 0 (no) | 1 (partial) | 2 (yes). Returns 0..100. */
export function domainScore(responses: Record<string, number>): number {
  const vals = Object.values(responses);
  if (!vals.length) return 0;
  const max = vals.length * 2;
  const sum = vals.reduce((a, b) => a + Math.max(0, Math.min(2, b)), 0);
  return Math.round((sum / max) * 100);
}

// ── Risk heat map (likelihood × impact) ──────────────────────
export type HeatCell = {
  likelihood: RiskRating;
  impact: RiskRating;
  controls: string[];
};

const RANK: Record<RiskRating, number> = { low: 0, med: 1, high: 2 };

export type RiskInput = {
  controlTitle: string;
  riskWeight: number; // impact driver
  status: "not_implemented" | "partial"; // likelihood driver
  _likelihood?: RiskRating; // optional override (data-store–derived)
  _impact?: RiskRating; // optional override (data-store–derived)
};

/** Impact from risk weight; likelihood from status. */
export function riskOf(input: RiskInput): {
  likelihood: RiskRating;
  impact: RiskRating;
} {
  const impact: RiskRating =
    input.riskWeight >= 5 ? "high" : input.riskWeight >= 3 ? "med" : "low";
  const likelihood: RiskRating =
    input.status === "not_implemented" ? "high" : "med";
  return { likelihood, impact };
}

/**
 * Build the 3×3 likelihood×impact grid, bucketing controls into cells.
 * Supports optional `_likelihood`/`_impact` overrides on inputs (used by
 * dataStoreRiskInputs so the grid reflects real store risk, not just control
 * status). Falls back to `riskOf()` when overrides are absent.
 */
export function buildHeatMap(inputs: RiskInput[]): Record<string, string[]> {
  const grid: Record<string, string[]> = {};
  for (const i of inputs) {
    const lk = (i as any)._likelihood ?? riskOf(i).likelihood;
    const im = (i as any)._impact ?? riskOf(i).impact;
    const key = `${lk}:${im}`;
    (grid[key] ??= []).push(i.controlTitle);
  }
  return grid;
}

/** Zone colour for a cell (green / amber / red) from likelihood+impact. */
export function riskZone(
  likelihood: RiskRating,
  impact: RiskRating,
): "low" | "med" | "high" {
  const sum = RANK[likelihood] + RANK[impact];
  if (sum >= 3) return "high";
  if (sum >= 1) return "med";
  return "low";
}

/**
 * Derive risk-input entries from data store views so the heat map reflects
 * actual data exposure (stores, cross-border, encryption, sensitivity).
 * Each store maps to a control-like entry whose position on the grid is
 * driven by the store's computed risk score.
 */
export function dataStoreRiskInputs(
  stores: {
    name: string;
    risk: number;
    crossBorder: boolean;
    encryptionAtRest: boolean;
    sensitive: boolean;
    childrensData: boolean;
    environment: string;
    accessCount: number;
  }[],
): RiskInput[] {
  return stores.map((s) => {
    // 0-33 → low, 34-66 → med, 67-100 → high
    const lk: RiskRating = s.risk >= 67 ? "high" : s.risk >= 34 ? "med" : "low";
    const im: RiskRating = s.risk >= 67 ? "high" : s.risk >= 34 ? "med" : "low";

    const tags: string[] = [s.name];
    if (s.crossBorder) tags.push("§16 cross-border");
    if (!s.encryptionAtRest) tags.push("no encryption");
    if (s.sensitive) tags.push("sensitive");
    if (s.childrensData) tags.push("children's data");
    if (s.environment === "prod") tags.push("production");
    if (s.accessCount === 0) tags.push("no access controls");

    return {
      controlTitle: tags.join(" · "),
      riskWeight: Math.max(1, Math.round(s.risk / 10)),
      status: lk === "high" ? "not_implemented" : "partial",
      _likelihood: lk,
      _impact: im,
    };
  });
}
