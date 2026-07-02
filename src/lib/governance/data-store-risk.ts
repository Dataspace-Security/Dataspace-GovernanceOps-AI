/**
 * Data Store risk scoring (Sprint 39). Pure, deterministic — the source of
 * truth for the register's risk chips, the cross-border (§16) flag, and the
 * retention (§8(7)) status. No DB, no I/O.
 */

export type RiskBand = "low" | "medium" | "high" | "critical";

/**
 * Regions that keep data within India (no cross-border transfer under §16).
 * Hardcoded for now; an admin-editable allow-list is a later extension.
 */
export const INDIA_REGIONS = [
  "ap-south-1", // AWS Mumbai
  "ap-south-2", // AWS Hyderabad
  "centralindia", // Azure Central India
  "southindia", // Azure South India
  "westindia", // Azure West India
  "asia-south1", // GCP Mumbai
  "asia-south2", // GCP Delhi
  "in", // generic
  "india",
  "on_prem_india",
];

/** True when the storage region is outside India (a §16 transfer signal). */
export function isCrossBorder(region?: string | null): boolean {
  if (!region) return false; // unknown ≠ cross-border (don't over-flag)
  const r = region.trim().toLowerCase();
  if (!r) return false;
  return !INDIA_REGIONS.some((allowed) => r === allowed || r.includes(allowed));
}

export type StoreRiskInput = {
  sensitive?: boolean;
  childrensData?: boolean;
  crossBorder?: boolean;
  encryptionAtRest?: boolean;
  environment?: string; // prod | staging | dev
};

/**
 * Pure 0–100 risk score. Weighted by the factors that matter for DPDP exposure:
 * sensitivity of the data, children's data, cross-border location, lack of
 * encryption at rest, and whether it's a production store (real data).
 */
export function storeRiskScore(i: StoreRiskInput): number {
  let score = 0;
  if (i.sensitive) score += 30;
  if (i.childrensData) score += 25;
  if (i.crossBorder) score += 20;
  if (!i.encryptionAtRest) score += 20;
  if ((i.environment ?? "prod") === "prod") score += 5;
  return Math.min(100, score);
}

/** Pure: map a 0–100 score to a band. */
export function riskBand(score: number): RiskBand {
  if (score >= 75) return "critical";
  if (score >= 50) return "high";
  if (score >= 25) return "medium";
  return "low";
}

export type RetentionStatus = "n/a" | "ok" | "approaching" | "overdue";

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Pure retention status (§8(7)). Compares the age of the oldest record against
 * the configured retention window. "approaching" once ≥ 90% of the window has
 * elapsed; "overdue" past it. n/a when either input is missing.
 */
export function retentionStatus(
  retentionDays?: number | null,
  oldestRecordAt?: Date | null,
  now: Date = new Date(),
): RetentionStatus {
  if (!retentionDays || retentionDays <= 0 || !oldestRecordAt) return "n/a";
  const ageDays = (now.getTime() - oldestRecordAt.getTime()) / DAY_MS;
  if (ageDays > retentionDays) return "overdue";
  if (ageDays >= retentionDays * 0.9) return "approaching";
  return "ok";
}
