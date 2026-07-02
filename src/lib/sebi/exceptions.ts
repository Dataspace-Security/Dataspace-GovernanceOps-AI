/**
 * SEBI CSCRF Exception Register (Phase 6, SEBI-P6.3). Transcribed from the
 * master circular §4.4 + Box Item 2 + Table 20: all open observations after a
 * follow-on cyber audit and/or VAPT shall be categorised (indicative categories
 * below), placed before the IT Committee for REs, and closed per timelines
 * approved by the Board / Partners / Proprietor.
 *
 * Pure module — no DB, no Next. `now` is always injected for testability.
 */

export type ExceptionSource = "vapt" | "cyber_audit" | "other";

export const EXCEPTION_SOURCE_LABEL: Record<ExceptionSource, string> = {
  vapt: "VAPT",
  cyber_audit: "Cyber audit",
  other: "Other",
};

export type ExceptionCategory =
  | "absence_of_control"
  | "control_with_exceptions"
  | "inconsistently_implemented";

/** Table 20 — indicative categories of open observations after follow-on audit. */
export const EXCEPTION_CATEGORIES: {
  key: ExceptionCategory;
  label: string;
  example: string;
}[] = [
  {
    key: "absence_of_control",
    label: "Absence of security control",
    example: "MFA not implemented.",
  },
  {
    key: "control_with_exceptions",
    label: "Security control exists but with exceptions",
    example: "Data-at-rest and data-in-motion encryption is partially present.",
  },
  {
    key: "inconsistently_implemented",
    label: "Security control in place but not consistently implemented",
    example:
      "Asset inventory is maintained, but newly onboarded assets are not inventoried.",
  },
];

export const EXCEPTION_CATEGORY_LABEL: Record<ExceptionCategory, string> =
  Object.fromEntries(
    EXCEPTION_CATEGORIES.map((c) => [c.key, c.label]),
  ) as Record<ExceptionCategory, string>;

export const EXCEPTION_RISK_RATINGS = [
  "critical",
  "high",
  "medium",
  "low",
] as const;
export type ExceptionRisk = (typeof EXCEPTION_RISK_RATINGS)[number];

export function isExceptionRisk(v: string): v is ExceptionRisk {
  return (EXCEPTION_RISK_RATINGS as readonly string[]).includes(v);
}

export type ExceptionInput = {
  closed: boolean;
  boardApproved: boolean;
  approvedTimeline: Date | null;
  riskRating: string;
};

export type ExceptionSummary = {
  total: number;
  open: number;
  /** Open exceptions not yet approved by the Board / IT Committee. */
  unapproved: number;
  /** Open exceptions whose board-approved closure timeline has lapsed. */
  overdue: number;
  /** Open critical/high observations. */
  openHighRisk: number;
};

export function summarizeExceptions(
  rows: ExceptionInput[],
  now: Date,
): ExceptionSummary {
  const s: ExceptionSummary = {
    total: rows.length,
    open: 0,
    unapproved: 0,
    overdue: 0,
    openHighRisk: 0,
  };
  for (const r of rows) {
    if (r.closed) continue;
    s.open++;
    if (!r.boardApproved) s.unapproved++;
    if (r.approvedTimeline && r.approvedTimeline.getTime() < now.getTime()) {
      s.overdue++;
    }
    if (r.riskRating === "critical" || r.riskRating === "high") {
      s.openHighRisk++;
    }
  }
  return s;
}
