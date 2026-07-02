/**
 * SEBI CSCRF Submission Tracker (Phase 3, SEBI-P3.3).
 *
 * A consolidated register of every statutory CSCRF filing and the authority it
 * goes to. Reporting authorities are transcribed from the master circular
 * (SEBI/HO/ITD-1/ITD_CSC_EXT/P/CIR/2024/113, 20 Aug 2024) Tables 17 (VAPT) and
 * 23 (cyber audit), which are identical:
 *   - Stock Brokers / Depository Participants → Stock Exchanges / Depositories
 *   - Investment Advisers → BASL
 *   - MIIs and the rest of the REs → SEBI
 *
 * The `ReportingAuthority` type/labels are shared with the cyber-audit module.
 * Pure module — no DB, no Next. `now` is always injected for testability.
 */

import { type ReportingAuthority } from "./cyber-audit";

export {
  type ReportingAuthority,
  REPORTING_AUTHORITY_LABEL,
} from "./cyber-audit";

export type SubmissionKind =
  | "vapt_report"
  | "cyber_audit_report"
  | "cci"
  | "quarterly_threat_intel"
  | "mdceo_declaration"
  | "exception_report"
  | "other";

export const SUBMISSION_KIND_ORDER: SubmissionKind[] = [
  "vapt_report",
  "cyber_audit_report",
  "cci",
  "quarterly_threat_intel",
  "mdceo_declaration",
  "exception_report",
  "other",
];

export const SUBMISSION_KIND_LABEL: Record<SubmissionKind, string> = {
  vapt_report: "VAPT report",
  cyber_audit_report: "Cyber-audit report",
  cci: "Cyber Capability Index (CCI)",
  quarterly_threat_intel: "Quarterly threat-intel report",
  mdceo_declaration: "MD/CEO compliance declaration",
  exception_report: "Exception report",
  other: "Other",
};

/** Recorded submission status (overdue is derived separately). */
export type SubmissionStatus = "pending" | "submitted" | "acknowledged";

export const SUBMISSION_STATUS_LABEL: Record<SubmissionStatus, string> = {
  pending: "Pending",
  submitted: "Submitted",
  acknowledged: "Acknowledged",
};

/**
 * Best-effort reporting authority for an RE type (Tables 17/23). The field is
 * stored and user-editable; this only supplies a sensible default.
 */
export function suggestReportingAuthority(reType: string): ReportingAuthority {
  if (reType === "stock_broker" || reType === "depository_participant") {
    return "stock_exchanges_depositories";
  }
  if (reType === "investment_adviser") return "basl";
  return "sebi";
}

/** Display state of a submission, including derived "overdue". */
export type SubmissionState =
  | "pending"
  | "submitted"
  | "acknowledged"
  | "overdue";

export function submissionState(
  s: { status: SubmissionStatus; dueAt: Date | null },
  now: Date,
): SubmissionState {
  if (s.status === "submitted" || s.status === "acknowledged") return s.status;
  if (s.dueAt && s.dueAt.getTime() < now.getTime()) return "overdue";
  return "pending";
}

export type SubmissionSummary = {
  total: number;
  pending: number;
  overdue: number;
  submitted: number;
  acknowledged: number;
};

export function summarizeSubmissions(
  rows: { status: SubmissionStatus; dueAt: Date | null }[],
  now: Date,
): SubmissionSummary {
  const s: SubmissionSummary = {
    total: rows.length,
    pending: 0,
    overdue: 0,
    submitted: 0,
    acknowledged: 0,
  };
  for (const r of rows) {
    switch (submissionState(r, now)) {
      case "overdue":
        s.overdue++;
        break;
      case "submitted":
        s.submitted++;
        break;
      case "acknowledged":
        s.acknowledged++;
        break;
      default:
        s.pending++;
    }
  }
  return s;
}

/** Submissions whose due date has lapsed and which are not yet submitted (#284-style escalation). */
export type OverdueSubmission = {
  id: string;
  kind: SubmissionKind;
  periodLabel: string;
  dueAt: Date;
};

export function overdueSubmissions(
  rows: {
    id: string;
    kind: SubmissionKind;
    periodLabel: string;
    status: SubmissionStatus;
    dueAt: Date | null;
  }[],
  now: Date,
): OverdueSubmission[] {
  const out: OverdueSubmission[] = [];
  for (const r of rows) {
    if (submissionState(r, now) === "overdue" && r.dueAt) {
      out.push({
        id: r.id,
        kind: r.kind,
        periodLabel: r.periodLabel,
        dueAt: r.dueAt,
      });
    }
  }
  return out;
}
