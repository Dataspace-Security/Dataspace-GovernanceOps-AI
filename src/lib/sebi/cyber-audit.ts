/**
 * SEBI CSCRF Cyber-Audit Workflow (Phase 3, SEBI-P3.2).
 *
 * Models a CSCRF compliance cyber audit and its statutory timeline, transcribed
 * from the master circular (SEBI/HO/ITD-1/ITD_CSC_EXT/P/CIR/2024/113, 20 Aug
 * 2024) §4.4 + Annexure-B:
 *   - Coverage: 100% of critical systems + 25% of non-critical (sample basis).
 *   - Table 21 (periodicity): MIIs / Qualified REs — and Mid-/Small-size REs
 *     providing Internet-Based Trading (IBT) or Algo trading — at least twice a
 *     year; the rest at least once a year.
 *   - Table 22 (timeline): report submission within 1 month of completion (after
 *     IT Committee approval); closure of findings within 3 months of report
 *     submission (graded by criticality); follow-on audit within 5 months of
 *     completion.
 *   - Table 23 (reporting authority): Stock Brokers / Depository Participants →
 *     Stock Exchanges / Depositories; Investment Advisers → BASL; MIIs and the
 *     rest of the REs → SEBI.
 *
 * Severity counting + deadline classification are shared with the VAPT register
 * (lib/sebi/vapt) so the two registers stay consistent.
 *
 * Pure module — no DB, no Next. `now` is always injected for testability.
 */

import type { SebiReCategory } from "./profile";
import {
  deadlineState,
  totalCount,
  type SeverityCounts,
  type DeadlineState,
} from "./vapt";

export {
  totalCount,
  closurePct,
  type SeverityCounts,
  type DeadlineState,
} from "./vapt";

export type CyberAuditStatus =
  | "planned"
  | "in_progress"
  | "report_submitted"
  | "closure_in_progress"
  | "follow_on"
  | "closed";

export const CYBER_AUDIT_STATUS_ORDER: CyberAuditStatus[] = [
  "planned",
  "in_progress",
  "report_submitted",
  "closure_in_progress",
  "follow_on",
  "closed",
];

export const CYBER_AUDIT_STATUS_LABEL: Record<CyberAuditStatus, string> = {
  planned: "Planned",
  in_progress: "In progress",
  report_submitted: "Report submitted",
  closure_in_progress: "Closure in progress",
  follow_on: "Follow-on audit",
  closed: "Closed",
};

const DAY_MS = 86_400_000;

// Table 22 timelines (calendar months approximated as 30-day windows).
export const CA_REPORT_DAYS = 30; // report ≤ 1 month of completion
export const CA_CLOSURE_DAYS_AFTER_REPORT = 90; // closure ≤ 3 months of report
export const CA_FOLLOW_ON_DAYS = 150; // follow-on ≤ 5 months of completion

export type CyberAuditPeriodicity = "twice_yearly" | "annual";

/**
 * Table 21 periodicity. MIIs and Qualified REs audit at least twice a year;
 * Mid-/Small-size REs do too IF they provide IBT or Algo trading; the rest once.
 */
export function cyberAuditPeriodicity(
  category: SebiReCategory,
  providesIbtOrAlgo: boolean,
): CyberAuditPeriodicity {
  if (category === "mii" || category === "qualified") return "twice_yearly";
  if (
    (category === "mid_size" || category === "small_size") &&
    providesIbtOrAlgo
  ) {
    return "twice_yearly";
  }
  return "annual";
}

/** Table 23 reporting authority. */
export type ReportingAuthority =
  | "stock_exchanges_depositories"
  | "basl"
  | "sebi";

export const REPORTING_AUTHORITY_LABEL: Record<ReportingAuthority, string> = {
  stock_exchanges_depositories: "Stock Exchanges / Depositories",
  basl: "BASL",
  sebi: "SEBI",
};

export type CyberAuditInput = {
  completedAt: Date | null;
  reportSubmittedAt: Date | null;
  followOnAuditAt: Date | null;
  open: SeverityCounts;
};

export type CyberAuditTimeline = {
  reportDueAt: Date | null;
  closureDueAt: Date | null;
  followOnDueAt: Date | null;
  reportState: DeadlineState;
  closureState: DeadlineState;
  followOnState: DeadlineState;
};

/**
 * Compute the three Table-22 deadlines + their state. Report and follow-on
 * clocks start at audit completion; the closure clock starts at report
 * submission (falling back to the expected report-due date until the report is
 * actually submitted). Closure is "done" once no open observations remain;
 * follow-on is "done" once a follow-on date is recorded.
 */
export function cyberAuditTimeline(
  v: CyberAuditInput,
  now: Date,
): CyberAuditTimeline {
  const reportDueAt = v.completedAt
    ? new Date(v.completedAt.getTime() + CA_REPORT_DAYS * DAY_MS)
    : null;
  const closureBase = v.reportSubmittedAt ?? reportDueAt;
  const closureDueAt = closureBase
    ? new Date(closureBase.getTime() + CA_CLOSURE_DAYS_AFTER_REPORT * DAY_MS)
    : null;
  const followOnDueAt = v.completedAt
    ? new Date(v.completedAt.getTime() + CA_FOLLOW_ON_DAYS * DAY_MS)
    : null;

  const closureDone = totalCount(v.open) === 0 ? now : null;

  return {
    reportDueAt,
    closureDueAt,
    followOnDueAt,
    reportState: deadlineState(reportDueAt, now, v.reportSubmittedAt),
    closureState: deadlineState(closureDueAt, now, closureDone),
    followOnState: deadlineState(followOnDueAt, now, v.followOnAuditAt),
  };
}

/** Critical-system coverage 0..100 (§4.4 target: 100%). */
export function criticalCoveragePct(covered: number, total: number): number {
  if (total <= 0) return covered > 0 ? 100 : 0;
  return Math.min(100, Math.round((covered / total) * 100));
}

export type CyberAuditDeadline = {
  label: string;
  dueAt: Date;
  state: DeadlineState;
};

/**
 * The three Table-22 deadlines of one cyber audit as a flat list (skipping any
 * not yet anchored). Feeds the compliance calendar and notification escalation.
 */
export function cyberAuditDeadlines(
  v: CyberAuditInput,
  now: Date,
): CyberAuditDeadline[] {
  const t = cyberAuditTimeline(v, now);
  const out: CyberAuditDeadline[] = [];
  if (t.reportDueAt)
    out.push({
      label: "Cyber-audit report",
      dueAt: t.reportDueAt,
      state: t.reportState,
    });
  if (t.closureDueAt)
    out.push({
      label: "Cyber-audit closure",
      dueAt: t.closureDueAt,
      state: t.closureState,
    });
  if (t.followOnDueAt)
    out.push({
      label: "Cyber-audit follow-on",
      dueAt: t.followOnDueAt,
      state: t.followOnState,
    });
  return out;
}

export type CyberAuditSummary = {
  total: number;
  open: number; // audits not yet closed
  openCritical: number;
  openHigh: number;
  overdue: number; // audits with any overdue Table-22 deadline
};

export function summarizeCyberAudits(
  rows: (CyberAuditInput & { status: CyberAuditStatus })[],
  now: Date,
): CyberAuditSummary {
  const s: CyberAuditSummary = {
    total: rows.length,
    open: 0,
    openCritical: 0,
    openHigh: 0,
    overdue: 0,
  };
  for (const r of rows) {
    if (r.status !== "closed") s.open++;
    s.openCritical += r.open.critical;
    s.openHigh += r.open.high;
    const t = cyberAuditTimeline(r, now);
    if (
      t.reportState === "overdue" ||
      t.closureState === "overdue" ||
      t.followOnState === "overdue"
    ) {
      s.overdue++;
    }
  }
  return s;
}
