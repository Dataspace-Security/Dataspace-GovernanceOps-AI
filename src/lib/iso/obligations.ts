// Pure ISMS obligation-register + calendar logic (ISO/IEC 27001:2022).
// The register holds concrete dated obligations (surveillance audits, the
// recertification, periodic internal audits / management reviews / risk
// reviews); the calendar groups them by month. No DB/auth imports — `now` is
// always injected for testability.

export const ISO_OBLIGATION_TYPES = [
  { key: "surveillance", label: "Surveillance audit" },
  { key: "recertification", label: "Recertification audit" },
  { key: "internal_audit_due", label: "Internal audit" },
  { key: "mgmt_review_due", label: "Management review" },
  { key: "risk_review", label: "Risk reassessment" },
  { key: "soa_review", label: "SoA review" },
] as const;

export type IsoObligationType = (typeof ISO_OBLIGATION_TYPES)[number]["key"];

export function obligationTypeLabel(type: string): string {
  return ISO_OBLIGATION_TYPES.find((t) => t.key === type)?.label ?? type;
}

export const ISO_CADENCES = ["annual", "triennial", "adhoc"] as const;
export type IsoCadence = (typeof ISO_CADENCES)[number];

export const ISO_OBLIGATION_STATUSES = [
  "upcoming",
  "due",
  "overdue",
  "completed",
] as const;
export type IsoObligationStatus = (typeof ISO_OBLIGATION_STATUSES)[number];

/** Months added when a cadence rolls to its next occurrence (null = one-off). */
export function cadenceMonths(cadence: string): number | null {
  if (cadence === "annual") return 12;
  if (cadence === "triennial") return 36;
  return null;
}

/** Advance a due date by its cadence; null for ad-hoc (no recurrence). */
export function nextDueDate(dueDate: Date, cadence: string): Date | null {
  const months = cadenceMonths(cadence);
  if (months === null) return null;
  const d = new Date(dueDate);
  d.setMonth(d.getMonth() + months);
  return d;
}

/**
 * Derive a live status: completed wins; else overdue when past due, due within
 * the soon-window, otherwise upcoming.
 */
export function deriveObligationStatus(
  dueDate: Date,
  completedAt: Date | null,
  now: Date,
  soonWindowDays = 30,
): IsoObligationStatus {
  if (completedAt) return "completed";
  const ms = dueDate.getTime() - now.getTime();
  if (ms < 0) return "overdue";
  if (ms <= soonWindowDays * 86_400_000) return "due";
  return "upcoming";
}

export type ObligationLite = {
  dueDate: Date;
  completedAt: Date | null;
  cadence: string;
};

export type ObligationRollup = {
  total: number;
  overdue: number;
  due: number;
  upcoming: number;
  completed: number;
};

export function obligationRollup(
  items: ObligationLite[],
  now: Date,
): ObligationRollup {
  const r: ObligationRollup = {
    total: items.length,
    overdue: 0,
    due: 0,
    upcoming: 0,
    completed: 0,
  };
  for (const o of items) {
    const s = deriveObligationStatus(o.dueDate, o.completedAt, now);
    r[s]++;
  }
  return r;
}

/**
 * Suggest a standard ISMS obligation schedule from the certification record:
 * surveillance + recertification from the cert dates, plus annual internal
 * audit, management review and risk review one year out. Returns rows ready to
 * create; callers skip types already present in the register.
 */
export type SuggestedObligation = {
  type: IsoObligationType;
  title: string;
  cadence: IsoCadence;
  ownerRole: string;
  dueDate: Date;
};

export function suggestedObligations(
  cert: { nextAuditDate: Date | null; expiresAt: Date | null } | null,
  now: Date,
): SuggestedObligation[] {
  const inMonths = (n: number) => {
    const d = new Date(now);
    d.setMonth(d.getMonth() + n);
    return d;
  };
  const out: SuggestedObligation[] = [
    {
      type: "internal_audit_due",
      title: "Annual internal ISMS audit (clause 9.2)",
      cadence: "annual",
      ownerRole: "Internal Audit",
      dueDate: inMonths(12),
    },
    {
      type: "mgmt_review_due",
      title: "Annual management review (clause 9.3)",
      cadence: "annual",
      ownerRole: "Top management",
      dueDate: inMonths(12),
    },
    {
      type: "risk_review",
      title: "Information security risk reassessment (clause 6.1/8.2)",
      cadence: "annual",
      ownerRole: "Risk owner",
      dueDate: inMonths(12),
    },
  ];
  if (cert?.nextAuditDate && cert.nextAuditDate > now) {
    out.push({
      type: "surveillance",
      title: "Surveillance audit",
      cadence: "annual",
      ownerRole: "ISMS Manager",
      dueDate: cert.nextAuditDate,
    });
  }
  if (cert?.expiresAt && cert.expiresAt > now) {
    out.push({
      type: "recertification",
      title: "Recertification audit (certificate renewal)",
      cadence: "triennial",
      ownerRole: "ISMS Manager",
      dueDate: cert.expiresAt,
    });
  }
  return out;
}

// ── Calendar grouping ──────────────────────────────────────────────────────

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export type CalendarItem = {
  id: string;
  type: string;
  title: string;
  ownerRole: string | null;
  dueDate: Date;
  status: IsoObligationStatus;
};

export type CalendarMonth = {
  monthKey: string;
  label: string;
  items: CalendarItem[];
};

/** Group dated obligations into chronological months. */
export function groupByMonth(items: CalendarItem[]): CalendarMonth[] {
  const months = new Map<string, CalendarItem[]>();
  for (const it of items) {
    const y = it.dueDate.getUTCFullYear();
    const m = it.dueDate.getUTCMonth();
    const monthKey = `${y}-${String(m + 1).padStart(2, "0")}`;
    if (!months.has(monthKey)) months.set(monthKey, []);
    months.get(monthKey)!.push(it);
  }
  return [...months.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([monthKey, its]) => {
      const [y, m] = monthKey.split("-").map(Number);
      return {
        monthKey,
        label: `${MONTHS[m - 1]} ${y}`,
        items: its.sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime()),
      };
    });
}
