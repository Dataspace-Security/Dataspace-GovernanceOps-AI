/**
 * SEBI CSCRF VAPT Register (Phase 3, SEBI-P3.1).
 *
 * Models a Vulnerability Assessment & Penetration Testing engagement and the
 * statutory timeline that hangs off it. Everything here is transcribed from the
 * master circular (SEBI/HO/ITD-1/ITD_CSC_EXT/P/CIR/2024/113, 20 Aug 2024):
 *   - Standard DE.CM.S5 and §4.3 ("VAPT").
 *   - Annexure-A (VAPT Report Format) — scope areas (§3), severity bands and the
 *     identified-vs-open vulnerability summary (§6).
 *   - Table 19 (VAPT report submission and observations closure timeline):
 *       1. Report submission — within 1 month of completion of VAPT activity
 *          (after IT Committee approval).
 *       2. Closure of findings — within 3 months of submission of the VAPT
 *          report (a graded approach by criticality of observations).
 *       3. Revalidation of VAPT — within 5 months of completion of VAPT.
 *
 * Pure module — no DB, no Next. `now` is always injected for testability.
 */

export type VaptStatus =
  | "planned"
  | "in_progress"
  | "report_submitted"
  | "closure_in_progress"
  | "revalidated"
  | "closed";

export const VAPT_STATUS_ORDER: VaptStatus[] = [
  "planned",
  "in_progress",
  "report_submitted",
  "closure_in_progress",
  "revalidated",
  "closed",
];

export const VAPT_STATUS_LABEL: Record<VaptStatus, string> = {
  planned: "Planned",
  in_progress: "In progress",
  report_submitted: "Report submitted",
  closure_in_progress: "Closure in progress",
  revalidated: "Revalidated",
  closed: "Closed",
};

/** Severity bands used in the Annexure-A findings summary (§6.3 / §6.4). */
export const VAPT_SEVERITIES = ["critical", "high", "medium", "low"] as const;
export type VaptSeverity = (typeof VAPT_SEVERITIES)[number];

/** Scope areas of a VAPT engagement (Annexure-A §3, "Scope of VAPT"). */
export const VAPT_SCOPE_TYPES = [
  "va_infrastructure", // VA of infrastructure — internal & external
  "va_applications", // VA of applications — internal & external
  "external_pt", // External penetration testing — infra & applications
  "wifi_testing", // Wi-Fi testing
  "api_security", // API security testing
  "network_segmentation", // Network segmentation testing
  "mobile_app", // VA & PT of mobile applications
  "os_db_assessment", // OS and DB assessment
  "cloud", // VAPT of cloud implementation & deployments
  "configuration_audit", // Configuration audit
] as const;
export type VaptScopeType = (typeof VAPT_SCOPE_TYPES)[number];

export const VAPT_SCOPE_LABEL: Record<VaptScopeType, string> = {
  va_infrastructure: "VA of infrastructure (internal & external)",
  va_applications: "VA of applications (internal & external)",
  external_pt: "External penetration testing",
  wifi_testing: "Wi-Fi testing",
  api_security: "API security testing",
  network_segmentation: "Network segmentation testing",
  mobile_app: "VA & PT of mobile applications",
  os_db_assessment: "OS & DB assessment",
  cloud: "VAPT of cloud implementation",
  configuration_audit: "Configuration audit",
};

export function isVaptScopeType(s: string): s is VaptScopeType {
  return (VAPT_SCOPE_TYPES as readonly string[]).includes(s);
}

const DAY_MS = 86_400_000;

// Table 19 timelines (calendar months approximated as 30-day windows).
export const VAPT_REPORT_DAYS = 30; // report ≤ 1 month of completion
export const VAPT_CLOSURE_DAYS_AFTER_REPORT = 90; // closure ≤ 3 months of report
export const VAPT_REVALIDATION_DAYS = 150; // revalidation ≤ 5 months of completion

/** Days before a deadline at which it is flagged "due soon". */
export const VAPT_DUE_SOON_DAYS = 14;

export type SeverityCounts = {
  critical: number;
  high: number;
  medium: number;
  low: number;
};

export function totalCount(c: SeverityCounts): number {
  return c.critical + c.high + c.medium + c.low;
}

/** Vulnerabilities closed so far = identified − open (floored at 0). */
export function closedCount(
  identified: SeverityCounts,
  open: SeverityCounts,
): number {
  return Math.max(0, totalCount(identified) - totalCount(open));
}

/** Closure progress 0..100 over all identified vulnerabilities. */
export function closurePct(
  identified: SeverityCounts,
  open: SeverityCounts,
): number {
  const total = totalCount(identified);
  if (total === 0) return 100;
  return Math.round((closedCount(identified, open) / total) * 100);
}

export type DeadlineState = "done" | "on_track" | "due_soon" | "overdue";

/** Classify a single deadline relative to `now` (done if its work is complete). */
export function deadlineState(
  dueAt: Date | null,
  now: Date,
  doneAt: Date | null,
): DeadlineState {
  if (doneAt) return "done";
  if (!dueAt) return "on_track";
  const remaining = dueAt.getTime() - now.getTime();
  if (remaining < 0) return "overdue";
  if (remaining <= VAPT_DUE_SOON_DAYS * DAY_MS) return "due_soon";
  return "on_track";
}

export type VaptInput = {
  completedAt: Date | null;
  reportSubmittedAt: Date | null;
  revalidatedAt: Date | null;
  open: SeverityCounts;
};

export type VaptTimeline = {
  reportDueAt: Date | null;
  closureDueAt: Date | null;
  revalidationDueAt: Date | null;
  reportState: DeadlineState;
  closureState: DeadlineState;
  revalidationState: DeadlineState;
};

/**
 * Compute the three Table-19 deadlines + their state. The report and
 * revalidation clocks start at VAPT completion; the closure clock starts at
 * report submission (falling back to the expected report-due date until the
 * report is actually submitted). Closure is "done" once no open vulnerabilities
 * remain; revalidation is "done" once a revalidation date is recorded.
 */
export function vaptTimeline(v: VaptInput, now: Date): VaptTimeline {
  const reportDueAt = v.completedAt
    ? new Date(v.completedAt.getTime() + VAPT_REPORT_DAYS * DAY_MS)
    : null;
  const closureBase = v.reportSubmittedAt ?? reportDueAt;
  const closureDueAt = closureBase
    ? new Date(closureBase.getTime() + VAPT_CLOSURE_DAYS_AFTER_REPORT * DAY_MS)
    : null;
  const revalidationDueAt = v.completedAt
    ? new Date(v.completedAt.getTime() + VAPT_REVALIDATION_DAYS * DAY_MS)
    : null;

  const closureDone = totalCount(v.open) === 0 ? now : null;

  return {
    reportDueAt,
    closureDueAt,
    revalidationDueAt,
    reportState: deadlineState(reportDueAt, now, v.reportSubmittedAt),
    closureState: deadlineState(closureDueAt, now, closureDone),
    revalidationState: deadlineState(revalidationDueAt, now, v.revalidatedAt),
  };
}

export type VaptDeadline = { label: string; dueAt: Date; state: DeadlineState };

/**
 * The three Table-19 deadlines of one VAPT engagement as a flat list (skipping
 * any not yet anchored). Feeds the compliance calendar (future, not-done) and
 * the notification escalation (overdue).
 */
export function vaptDeadlines(v: VaptInput, now: Date): VaptDeadline[] {
  const t = vaptTimeline(v, now);
  const out: VaptDeadline[] = [];
  if (t.reportDueAt)
    out.push({
      label: "VAPT report",
      dueAt: t.reportDueAt,
      state: t.reportState,
    });
  if (t.closureDueAt)
    out.push({
      label: "VAPT closure",
      dueAt: t.closureDueAt,
      state: t.closureState,
    });
  if (t.revalidationDueAt)
    out.push({
      label: "VAPT revalidation",
      dueAt: t.revalidationDueAt,
      state: t.revalidationState,
    });
  return out;
}

export type VaptSummary = {
  total: number;
  open: number; // engagements not yet closed
  openCritical: number;
  openHigh: number;
  overdue: number; // engagements with any overdue Table-19 deadline
};

/** Roll up a set of engagements for the register KPIs. */
export function summarizeVapt(
  rows: (VaptInput & { status: VaptStatus })[],
  now: Date,
): VaptSummary {
  const s: VaptSummary = {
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
    const t = vaptTimeline(r, now);
    if (
      t.reportState === "overdue" ||
      t.closureState === "overdue" ||
      t.revalidationState === "overdue"
    ) {
      s.overdue++;
    }
  }
  return s;
}
