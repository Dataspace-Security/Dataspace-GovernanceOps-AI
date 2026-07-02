/**
 * Sprint 27 — consent ledger logic. The ledger is append-only: every grant or
 * withdrawal is a new row. "Current" consent is always *derived* (latest entry
 * per subject+purpose), never mutated. Pure + deterministic for testing.
 */

export type LedgerEntry = {
  subjectRef: string;
  purposeId: string;
  granted: boolean;
  createdAt: Date;
};

export type CurrentConsent = {
  subjectRef: string;
  purposeId: string;
  granted: boolean;
};

/** Latest grant/withdraw per (subjectRef, purposeId) across the append-only log. */
export function currentConsents(entries: LedgerEntry[]): CurrentConsent[] {
  const latest = new Map<string, LedgerEntry>();
  for (const e of entries) {
    const key = `${e.subjectRef}::${e.purposeId}`;
    const prev = latest.get(key);
    if (!prev || e.createdAt.getTime() > prev.createdAt.getTime()) {
      latest.set(key, e);
    }
  }
  return [...latest.values()].map((e) => ({
    subjectRef: e.subjectRef,
    purposeId: e.purposeId,
    granted: e.granted,
  }));
}

export type GrantStats = { granted: number; withdrawn: number; rate: number };

/** Granted vs withdrawn counts (and grant rate) for one purpose, from current state. */
export function grantStats(
  entries: LedgerEntry[],
  purposeId: string,
): GrantStats {
  const current = currentConsents(entries).filter(
    (c) => c.purposeId === purposeId,
  );
  const granted = current.filter((c) => c.granted).length;
  const withdrawn = current.length - granted;
  const rate = current.length
    ? Math.round((granted / current.length) * 100)
    : 0;
  return { granted, withdrawn, rate };
}
