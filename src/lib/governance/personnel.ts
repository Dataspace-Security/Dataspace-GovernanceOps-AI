/**
 * Personnel accountability logic (Sprint 39). Pure, deterministic — training
 * coverage, offboarding access hygiene. Supports DPDP §8(5) reasonable security
 * safeguards + accountability. No DB, no I/O.
 */

export type PersonnelLike = {
  id: string;
  status: string; // active | offboarded
  accessCount: number; // current access rows
  ackedVersionIds: string[]; // training versions this person has acknowledged
};

/**
 * Pure: % of *active* personnel who have acknowledged the current training
 * version. Offboarded staff are excluded from the denominator. Returns 0 when
 * there is no active staff or no published training.
 */
export function trainingCoverage(
  people: PersonnelLike[],
  currentVersionId: string | null,
): number {
  if (!currentVersionId) return 0;
  const active = people.filter((p) => p.status === "active");
  if (active.length === 0) return 0;
  const acked = active.filter((p) =>
    p.ackedVersionIds.includes(currentVersionId),
  ).length;
  return Math.round((acked / active.length) * 100);
}

/** Pure: an offboarded person whose access has been fully revoked. */
export function accessRevoked(p: PersonnelLike): boolean {
  return p.status === "offboarded" && p.accessCount === 0;
}

/**
 * Pure: stale access — offboarded but still holding access rows. This is the
 * thing an auditor flags, so the console surfaces it as an action item.
 */
export function staleAccess(p: PersonnelLike): boolean {
  return p.status === "offboarded" && p.accessCount > 0;
}

/** Pure: count of personnel with stale access across the org. */
export function staleAccessCount(people: PersonnelLike[]): number {
  return people.filter(staleAccess).length;
}
