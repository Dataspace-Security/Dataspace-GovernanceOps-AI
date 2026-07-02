/**
 * Governance-contact completeness (DPDP §8 published DPO/contact, §13 grievance
 * officer). Pure + testable: given the org's 0–2 contact rows, derive whether
 * each mandatory designation is satisfied. The DPO contact must be *published*
 * (§8 requires it be made available to data principals); the grievance officer
 * just needs name + email (§13 redressal mechanism).
 */

export type ContactRole = "dpo" | "grievance";

export type ContactLike = {
  role: ContactRole;
  name: string;
  email: string;
  published: boolean;
};

const filled = (c: ContactLike | undefined): boolean =>
  !!c && c.name.trim().length > 0 && c.email.trim().length > 0;

export type GovernanceContactStatus = {
  dpoDesignated: boolean;
  grievanceConfigured: boolean;
};

export function governanceContactStatus(
  contacts: ContactLike[],
): GovernanceContactStatus {
  const dpo = contacts.find((c) => c.role === "dpo");
  const grievance = contacts.find((c) => c.role === "grievance");
  return {
    // §8 — must be published (made available) to count.
    dpoDesignated: filled(dpo) && !!dpo?.published,
    // §13 — a reachable officer is enough.
    grievanceConfigured: filled(grievance),
  };
}
