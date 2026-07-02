/**
 * Consultant licensing (Sprint 40, S40-4). A consultant holds seats for a
 * framework; each client-org assignment consumes one. Pure seat math —
 * the DB writes (grant entitlement + bump seatsUsed) live in the API route.
 */

export type LicenseLike = { seatsTotal: number; seatsUsed: number };

/** Seats remaining (never negative). */
export function seatsAvailable(l: LicenseLike): number {
  return Math.max(0, l.seatsTotal - l.seatsUsed);
}

/** Whether another client can be assigned under this license. */
export function canAssign(l: LicenseLike): boolean {
  return seatsAvailable(l) > 0;
}
