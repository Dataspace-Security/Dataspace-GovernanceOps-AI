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

export type CadenceState = "current" | "due_soon" | "overdue" | "never";

export type CadenceInfo = {
  state: CadenceState;
  /** Whole days overdue (0 unless state === "overdue"). */
  overdueByDays: number;
  /** Whole days until due (null when overdue or never). */
  dueInDays: number | null;
};

/**
 * Classify a periodic obligation's cadence as of `now`, for ENFORCEMENT.
 * `never` = no record yet (a gap an SDF must action); `overdue` = past the
 * next-due date; `due_soon` = within `dueSoonDays`. A non-positive cadence means
 * "not enforced" → always current.
 */
export function cadenceState(
  lastAt: Date | null,
  cadenceDays: number,
  now: Date,
  dueSoonDays = 30,
): CadenceInfo {
  if (cadenceDays <= 0)
    return { state: "current", overdueByDays: 0, dueInDays: null };
  if (!lastAt) return { state: "never", overdueByDays: 0, dueInDays: null };
  const remainingMs = lastAt.getTime() + cadenceDays * DAY_MS - now.getTime();
  if (remainingMs < 0)
    return {
      state: "overdue",
      overdueByDays: Math.ceil(-remainingMs / DAY_MS),
      dueInDays: null,
    };
  const dueInDays = Math.ceil(remainingMs / DAY_MS);
  if (remainingMs <= dueSoonDays * DAY_MS)
    return { state: "due_soon", overdueByDays: 0, dueInDays };
  return { state: "current", overdueByDays: 0, dueInDays };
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

/** Roll the four Sec.10 duties up into a readiness verdict. */
export function sdfReadiness(i: SdfReadinessInput): SdfReadiness {
  const missing: string[] = [];
  if (!i.dpoAppointed)
    missing.push("Appoint a Data Protection Officer (Sec.10(2)(a))");
  if (!i.independentAuditor)
    missing.push("Appoint an independent data auditor (Sec.10(2)(b))");
  if (!i.periodicDpiaCurrent)
    missing.push("Conduct a periodic DPIA (Sec.10(2)(c))");
  if (!i.periodicAuditCurrent)
    missing.push("Complete a periodic data audit (Sec.10(2)(c))");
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
