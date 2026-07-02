/**
 * Consultant client-capacity + reassignment planning (S41). Pure — no DB/auth
 * imports — so it's unit-testable in isolation. DB reads/writes that feed these
 * live in the API routes and src/lib/consultant.ts.
 */

export type CapacityLike = {
  /** Active client engagements the consultant currently holds. */
  activeClients: number;
  /** Max clients allowed; null = unlimited (existing consultants default here). */
  maxClients: number | null;
};

/** Client slots remaining; Infinity when uncapped. Never negative. */
export function clientsRemaining(c: CapacityLike): number {
  if (c.maxClients === null) return Infinity;
  return Math.max(0, c.maxClients - c.activeClients);
}

/** Whether the consultant may take on another client. */
export function canOnboardClient(c: CapacityLike): boolean {
  return clientsRemaining(c) > 0;
}

export type SeatState = {
  frameworkKey: string;
  seatsTotal: number;
  seatsUsed: number;
};

export type ReassignInput = {
  /** Consultant-sourced framework keys currently entitled on the client org
   *  (plan/purchase-sourced entitlements belong to the org and never move). */
  clientFrameworks: string[];
  /** The gaining (receiving) consultant's state. */
  to: {
    capacity: CapacityLike;
    licenses: SeatState[];
  };
};

export type ReassignPlan = {
  ok: boolean;
  /** Human-readable reasons the reassignment cannot proceed (empty when ok). */
  blockers: string[];
  /** Consultant-sourced frameworks that will move A → B. */
  frameworksToMigrate: string[];
};

/**
 * Plan a client reassignment to another consultant. The losing consultant's
 * seats are released and the gaining consultant's consumed, so the gainer must
 * (a) have client capacity and (b) hold a free seat for each consultant-sourced
 * framework on the client. Returns blockers rather than throwing so the caller
 * can decide (we block with a clear error rather than orphan a framework).
 */
export function planReassignment(input: ReassignInput): ReassignPlan {
  const blockers: string[] = [];
  if (!canOnboardClient(input.to.capacity)) {
    blockers.push("The receiving consultant is at their client limit.");
  }
  const byKey = new Map(input.to.licenses.map((l) => [l.frameworkKey, l]));
  for (const fk of input.clientFrameworks) {
    const lic = byKey.get(fk);
    if (!lic) {
      blockers.push(`Receiving consultant has no ${fk} license.`);
      continue;
    }
    if (Math.max(0, lic.seatsTotal - lic.seatsUsed) <= 0) {
      blockers.push(`Receiving consultant has no free ${fk} seat.`);
    }
  }
  return {
    ok: blockers.length === 0,
    blockers,
    frameworksToMigrate: input.clientFrameworks,
  };
}
