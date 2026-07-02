import { currentConsents, type LedgerEntry } from "./ledger";

/**
 * S46-2 — consent-withdrawal → erasure linkage (UC-CON-02 / UC-DLC-02,
 * DPDP §8(7)(a)). Pure decision logic: given the subject's full ledger after a
 * withdrawal, decide whether an erasure work item should be opened.
 */

export type WithdrawalPolicyLike = {
  trigger: string; // RetentionTrigger
  scope: string; // RetentionScope
  targetRef: string | null; // purpose id/key for purpose-scoped policies
  legalHold: boolean;
};

export type WithdrawalDecision =
  | "create_erasure" // no remaining recorded basis → open an erasure request
  | "skip_other_basis" // another purpose is still granted for this subject
  | "skip_never_granted" // subject never actually granted consent (forgery guard)
  | "skip_legal_hold"; // a consent_withdrawn retention policy holds the data

export type WithdrawalDecisionOpts = {
  /**
   * Forgery guard for UNVERIFIED (public-portal) withdrawals: only open an
   * erasure item when the subject has at least one historical granted entry.
   * Verified paths (signed Consent Manager webhook, OTP-verified DPR resolve)
   * pass false.
   */
  requirePriorGrant?: boolean;
  /**
   * Additional identifiers a purpose-scoped policy may target (e.g. the
   * purpose's display key/name) — admins enter keys, the ledger stores cuids.
   */
  purposeAliases?: string[];
};

/** A consent_withdrawn policy applies when purpose-scoped to this purpose or org-wide. */
function policyApplies(
  p: WithdrawalPolicyLike,
  purposeRefs: string[],
): boolean {
  if (p.trigger !== "consent_withdrawn") return false;
  if (p.targetRef == null) return true;
  if (p.scope !== "purpose") return false;
  const target = p.targetRef.trim().toLowerCase();
  return purposeRefs.some((r) => r.trim().toLowerCase() === target);
}

/**
 * Decide the follow-up for a withdrawal of `purposeId` by `subjectRef`.
 * `entries` must be the subject's ledger INCLUDING the withdrawal entry.
 */
export function withdrawalErasureDecision(
  entries: LedgerEntry[],
  subjectRef: string,
  purposeId: string,
  policies: WithdrawalPolicyLike[],
  opts: WithdrawalDecisionOpts = {},
): WithdrawalDecision {
  const subjectEntries = entries.filter((e) => e.subjectRef === subjectRef);
  if (opts.requirePriorGrant && !subjectEntries.some((e) => e.granted)) {
    return "skip_never_granted";
  }
  const current = currentConsents(subjectEntries);
  const otherBasis = current.some(
    (c) => c.purposeId !== purposeId && c.granted,
  );
  if (otherBasis) return "skip_other_basis";
  const purposeRefs = [purposeId, ...(opts.purposeAliases ?? [])];
  if (policies.some((p) => policyApplies(p, purposeRefs) && p.legalHold)) {
    return "skip_legal_hold";
  }
  return "create_erasure";
}
