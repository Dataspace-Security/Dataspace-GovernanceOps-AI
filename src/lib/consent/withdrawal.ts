import { currentConsents, type LedgerEntry } from "./ledger";

/**
 * S46-2 — consent-withdrawal → erasure linkage (UC-CON-02 / UC-DLC-02,
 * DPDP §8(7)(a)). Pure decision logic: given the subject's full ledger after a
 * withdrawal, decide whether an erasure work item should be opened.
 */

export type WithdrawalPolicyLike = {
  trigger: string; // RetentionTrigger
  scope: string; // RetentionScope
  targetRef: string | null; // purpose id for purpose-scoped policies
  legalHold: boolean;
};

export type WithdrawalDecision =
  | "create_erasure" // no remaining recorded basis → open an erasure request
  | "skip_other_basis" // another purpose is still granted for this subject
  | "skip_legal_hold"; // a consent_withdrawn retention policy holds the data

/** A consent_withdrawn policy applies when purpose-scoped to this purpose or org-wide. */
function policyApplies(p: WithdrawalPolicyLike, purposeId: string): boolean {
  if (p.trigger !== "consent_withdrawn") return false;
  if (p.targetRef == null) return true;
  return p.scope === "purpose" && p.targetRef === purposeId;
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
): WithdrawalDecision {
  const current = currentConsents(
    entries.filter((e) => e.subjectRef === subjectRef),
  );
  const otherBasis = current.some(
    (c) => c.purposeId !== purposeId && c.granted,
  );
  if (otherBasis) return "skip_other_basis";
  if (policies.some((p) => policyApplies(p, purposeId) && p.legalHold)) {
    return "skip_legal_hold";
  }
  return "create_erasure";
}
