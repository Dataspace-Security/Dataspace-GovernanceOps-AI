/**
 * Children's data (DPDP §9; CHL). Pure + testable: age-gate maths, the strength
 * of a guardian-verification method, the org-level §9 readiness rollup, and a
 * status tally over guardian-consent records. No DB / no clock dependency
 * (callers pass `now`).
 */

export type GuardianVerifyMethod =
  "self_declared" | "id_document" | "digital_locker" | "payment_card" | "other";

export type GuardianConsentStatus = "pending" | "verified" | "withdrawn";

/** Age in whole years as of `now`. Returns 0 for a future DOB. */
export function ageInYears(dob: Date, now: Date): number {
  let age = now.getUTCFullYear() - dob.getUTCFullYear();
  const m = now.getUTCMonth() - dob.getUTCMonth();
  if (m < 0 || (m === 0 && now.getUTCDate() < dob.getUTCDate())) age--;
  return Math.max(0, age);
}

/** A data principal below `threshold` (DPDP: 18) is a child. */
export function isMinor(dob: Date, now: Date, threshold = 18): boolean {
  return ageInYears(dob, now) < threshold;
}

/**
 * Verification strength of a guardian-consent method. "strong" methods are
 * "verifiable" in the §9 sense (an authorised identity/age token); a bare
 * self-declaration is "basic".
 */
export function verificationStrength(
  method: GuardianVerifyMethod,
): "strong" | "basic" {
  return method === "id_document" ||
    method === "digital_locker" ||
    method === "payment_card"
    ? "strong"
    : "basic";
}

export type ChildrenConfigLike = {
  trackingRestricted: boolean;
  targetedAdsRestricted: boolean;
  detrimentAssessed: boolean;
  publicEnabled: boolean;
};

export type ChildrenReadiness = {
  /** All §9 obligations satisfied (only meaningful when the org processes children). */
  configured: boolean;
  /** §9(2): processing not detrimental to a child. */
  detrimentAssessed: boolean;
  /** §9(3): no behavioural tracking of children. */
  trackingRestricted: boolean;
  /** §9(3): no targeted advertising to children. */
  targetedAdsRestricted: boolean;
  /** §9(1): a way to capture verifiable parental consent exists. */
  consentFlowReady: boolean;
  /** Human-readable list of what is still missing. */
  missing: string[];
};

/**
 * Roll an org's §9 posture up into a readiness verdict. `verifiedConsents` is
 * the count of guardian-consent records in the `verified` state — the consent
 * flow counts as ready if the public age-gate is live OR at least one verifiable
 * consent has been captured.
 */
export function childrenReadiness(
  cfg: ChildrenConfigLike | null,
  verifiedConsents: number,
): ChildrenReadiness {
  const detrimentAssessed = cfg?.detrimentAssessed ?? false;
  const trackingRestricted = cfg?.trackingRestricted ?? false;
  const targetedAdsRestricted = cfg?.targetedAdsRestricted ?? false;
  const consentFlowReady =
    (cfg?.publicEnabled ?? false) || verifiedConsents > 0;

  const missing: string[] = [];
  if (!consentFlowReady)
    missing.push("Verifiable parental-consent flow (Sec.9(1))");
  if (!detrimentAssessed) missing.push("Detriment assessment (Sec.9(2))");
  if (!trackingRestricted)
    missing.push("Restrict behavioural tracking of children (Sec.9(3))");
  if (!targetedAdsRestricted)
    missing.push("Restrict targeted advertising to children (Sec.9(3))");

  return {
    configured: missing.length === 0,
    detrimentAssessed,
    trackingRestricted,
    targetedAdsRestricted,
    consentFlowReady,
    missing,
  };
}

export type GuardianConsentTally = {
  pending: number;
  verified: number;
  withdrawn: number;
  total: number;
};

/** Tally guardian-consent records by status. */
export function guardianConsentTally(
  rows: { status: GuardianConsentStatus }[],
): GuardianConsentTally {
  const t: GuardianConsentTally = {
    pending: 0,
    verified: 0,
    withdrawn: 0,
    total: rows.length,
  };
  for (const r of rows) t[r.status]++;
  return t;
}
