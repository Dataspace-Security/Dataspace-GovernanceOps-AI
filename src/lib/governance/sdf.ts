/**
 * Significant Data Fiduciary (DPDP §10; SDF). Pure + testable: the periodic
 * cadence check, the four §10 obligations rollup, and a data-audit status tally.
 * The four duties are derived from real data (the §8 DPO contact, the data-audit
 * register, the latest DPIA) — this module just classifies them.
 */

export type DataAuditStatus = "planned" | "in_progress" | "completed";

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Is `lastAt` within `cadenceDays` of `now`? A missing date (never done) is
 * never current. A non-positive cadence is treated as "always due" (false).
 */
export function withinCadence(
  lastAt: Date | null,
  cadenceDays: number,
  now: Date,
): boolean {
  if (!lastAt || cadenceDays <= 0) return false;
  return now.getTime() - lastAt.getTime() <= cadenceDays * DAY_MS;
}

/** Next-due date for a periodic obligation (null if never done). */
export function nextDue(lastAt: Date | null, cadenceDays: number): Date | null {
  if (!lastAt) return null;
  return new Date(lastAt.getTime() + cadenceDays * DAY_MS);
}

export type SdfReadinessInput = {
  /** §10(2)(a): a DPO is designated (reuses the §8 published DPO contact). */
  dpoAppointed: boolean;
  /** §10(2)(b): an independent data auditor is on record. */
  independentAuditor: boolean;
  /** §10(2)(c): a DPIA was done within the configured cadence. */
  periodicDpiaCurrent: boolean;
  /** §10(2)(c): a data audit was completed within the configured cadence. */
  periodicAuditCurrent: boolean;
};

export type SdfReadiness = SdfReadinessInput & {
  configured: boolean;
  missing: string[];
};

/** Roll the four §10 duties up into a readiness verdict. */
export function sdfReadiness(i: SdfReadinessInput): SdfReadiness {
  const missing: string[] = [];
  if (!i.dpoAppointed)
    missing.push("Appoint a Data Protection Officer (§10(2)(a))");
  if (!i.independentAuditor)
    missing.push("Appoint an independent data auditor (§10(2)(b))");
  if (!i.periodicDpiaCurrent)
    missing.push("Conduct a periodic DPIA (§10(2)(c))");
  if (!i.periodicAuditCurrent)
    missing.push("Complete a periodic data audit (§10(2)(c))");
  return { ...i, configured: missing.length === 0, missing };
}

export type DataAuditTally = {
  planned: number;
  in_progress: number;
  completed: number;
  total: number;
};

/** Tally data-audit records by status. */
export function dataAuditTally(
  rows: { status: DataAuditStatus }[],
): DataAuditTally {
  const t: DataAuditTally = {
    planned: 0,
    in_progress: 0,
    completed: 0,
    total: rows.length,
  };
  for (const r of rows) t[r.status]++;
  return t;
}
