/**
 * Bulk campaign cohort selection (EN-5). Pure + deterministic: given the
 * franchise population with each one's region + derived DPA state, pick the
 * vendorIds matching the campaign filter (e.g. "North franchises with a missing
 * or expired DPA"). Used by the campaign-create route.
 */

export type CohortMember = {
  vendorId: string;
  region: string | null;
  dpaState: string; // missing | active | expiring_soon | expired
};

export type CohortFilter = {
  region?: string | null;
  dpaStates?: string[] | null; // empty/absent = any
};

export function resolveCohort(
  members: CohortMember[],
  filter: CohortFilter,
): string[] {
  const states = filter.dpaStates?.length ? new Set(filter.dpaStates) : null;
  return members
    .filter(
      (m) =>
        (!filter.region || m.region === filter.region) &&
        (!states || states.has(m.dpaState)),
    )
    .map((m) => m.vendorId);
}
