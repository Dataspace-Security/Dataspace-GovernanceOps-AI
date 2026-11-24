/**
 * SEBI CSCRF Obligation Register (Sprint 40, S40-10).
 *
 * The recurring statutory obligations a SEBI Regulated Entity must run under the
 * CSCRF — VAPT, cyber audit, CART/red-teaming, cyber-resilience testing, SOC
 * efficacy, quarterly threat-intel reporting, MD/CEO declaration, CCI
 * self-assessment, CERT-In incident reporting, etc. Each is tied to the CSCRF
 * standard(s) and the Cyber Audit TOR clause it derives from.
 *
 * Cadences and deadlines are transcribed from the Cyber Audit TOR (Annexure G).
 * Calendar-anchored deadlines (e.g. "within 15 days of quarter-end") are noted
 * in the description; the tracker computes the next due date from the last
 * completion + the cadence interval, which is the conventional register model.
 *
 * Per-category scope & cadence (#282/#283) derive from the official sources:
 *   - Applicability keys off the CSCRF Exemption Table (circular §8, Tables
 *     25/26) via each obligation's linked standards — an obligation applies to
 *     an RE category iff at least one of its standards is applicable (i.e. not
 *     exempt) for that category. So red teaming / CART (DE.DP.S4), CCI
 *     (GV.OV.S4) and threat hunting (DE.DP.S5) fall away for the smaller
 *     categories exactly as the matrix mandates.
 *   - Cadence overrides encode the circular's category-specific frequencies:
 *     CCI (MIIs half-yearly third-party assessment, Qualified REs yearly
 *     self-assessment) and SOC functional efficacy (MIIs/Qualified half-yearly,
 *     remaining REs yearly).
 *
 * Pure module — no DB, no Next. `now` is always injected for testability.
 */

import { isStandardApplicable, type SebiReCategory } from "./profile";

export type Cadence =
  | "continuous"
  | "quarterly"
  | "half_yearly"
  | "annual"
  | "event_driven"
  | "per_release";

export type ObligationDef = {
  key: string;
  title: string;
  description: string;
  cadence: Cadence;
  /**
   * Per-category cadence overrides (#283). When the org's RE category has an
   * entry here it supersedes the default `cadence` — e.g. CCI is half-yearly
   * for MIIs but yearly for Qualified REs. Categories without an entry use the
   * default `cadence`.
   */
  cadenceByCategory?: Partial<Record<SebiReCategory, Cadence>>;
  /**
   * Explicit category scope. When set it overrides the standard-code
   * derivation in obligationAppliesTo — needed where the circular's duty does
   * not line up with a single exempt/non-exempt standard (e.g. the MD/CEO
   * declaration applies to every RE, the third-party cyber audit does not
   * apply to self-certification REs).
   */
  appliesTo?: SebiReCategory[];
  /** CSCRF standard codes this obligation evidences. */
  standardCodes: string[];
  /** Cyber Audit TOR (Annexure G) clause reference. */
  clause: string;
  /** Default accountable role. */
  owner: string;
};

export const SEBI_OBLIGATIONS: ObligationDef[] = [
  {
    key: "cyber_audit",
    title: "Cyber audit (CERT-In empanelled)",
    description:
      "Conduct a cyber audit through a CERT-In empanelled auditor and submit the final report to the Exchange within one month of completion. MIIs and Qualified REs: at least twice a year; other REs: annually (self-certification REs file the MD/CEO self-certification instead).",
    cadence: "annual",
    // Table 21 of the circular (mirrors cyberAuditPeriodicity in cyber-audit.ts).
    cadenceByCategory: { mii: "half_yearly", qualified: "half_yearly" },
    appliesTo: ["mii", "qualified", "mid_size", "small_size"],
    standardCodes: ["DE.CM.S5", "PR.IP.S14"],
    clause: "13(f)",
    owner: "CISO",
  },
  {
    key: "vapt_periodic",
    title: "Periodic VAPT (CERT-In empanelled)",
    description:
      "Comprehensive vulnerability assessment and penetration testing of critical systems by a CERT-In empanelled organisation — at least once a financial year for every RE (MIIs and Qualified REs: at least twice), with the report submitted to the Exchange within one month and closure of findings within three months.",
    cadence: "annual",
    cadenceByCategory: { mii: "half_yearly", qualified: "half_yearly" },
    standardCodes: ["DE.CM.S5"],
    clause: "13(e)",
    owner: "CISO",
  },
  {
    key: "vapt_major_release",
    title: "VAPT after every major release",
    description:
      "Perform Vulnerability Assessment & Penetration Testing after every major application/software release.",
    cadence: "per_release",
    standardCodes: ["DE.CM.S5", "PR.IP.S6"],
    clause: "13(g)",
    owner: "Security Engineering",
  },
  {
    key: "vapt_new_systems",
    title: "VAPT before commissioning new systems",
    description:
      "Perform VAPT prior to commissioning new systems, especially those part of or connected to critical systems.",
    cadence: "event_driven",
    standardCodes: ["DE.CM.S5"],
    clause: "13(c)(iii)",
    owner: "Security Engineering",
  },
  {
    key: "revalidation_vapt",
    title: "Time-bound revalidation VAPT",
    description:
      "Conduct revalidation VAPT in a time-bound manner post closure to confirm all open vulnerabilities are fixed.",
    cadence: "event_driven",
    standardCodes: ["DE.CM.S5", "PR.IP.S14"],
    clause: "13(c)(iv)",
    owner: "Security Engineering",
  },
  {
    key: "red_teaming",
    title: "Half-yearly red teaming",
    description:
      "Conduct red-teaming exercises on a half-yearly basis using independent red/blue teams.",
    cadence: "half_yearly",
    standardCodes: ["DE.DP.S4"],
    clause: "13(j)(i)",
    owner: "CISO",
  },
  {
    key: "cart",
    title: "Continuous Auditing & Red Teaming (CART)",
    description:
      "Operate a CART solution for continuous, automated security testing and attack-surface visibility.",
    cadence: "continuous",
    standardCodes: ["DE.DP.S4"],
    clause: "13(k)",
    owner: "SOC",
  },
  {
    key: "cyber_resilience_testing",
    title: "Scenario-based cyber resilience testing",
    description:
      "Conduct comprehensive scenario-based cyber-resilience testing at least twice a financial year (6-monthly), validating recovery within the prescribed RTO/RPO.",
    cadence: "half_yearly",
    standardCodes: ["RC.RP.S2"],
    clause: "15(i)(i)",
    owner: "BCP/DR Lead",
  },
  {
    key: "backup_restore_test",
    title: "Offline backup restore test",
    description:
      "Test offline, encrypted, immutable backups at least quarterly to ensure confidentiality, integrity and availability of data.",
    cadence: "quarterly",
    standardCodes: ["RC.RP.S4"],
    clause: "15(p)",
    owner: "IT Operations",
  },
  {
    key: "quarterly_threat_intel",
    title: "Quarterly threat-intel report to SEBI",
    description:
      "Submit quarterly reports on cyberattacks, threats, incidents and breaches within 15 days of quarter-end (Jun/Sep/Dec/Mar).",
    cadence: "quarterly",
    standardCodes: ["RS.CO.S1"],
    clause: "16(a)(ii)",
    owner: "CISO",
  },
  {
    key: "patch_compliance_report",
    title: "Quarterly patch-compliance report",
    description:
      "Track patch compliance across all IT systems and submit compliance reports to the IT Committee quarterly.",
    cadence: "quarterly",
    standardCodes: ["PR.MA.S3"],
    clause: "11(c)(vii)",
    owner: "IT Operations",
  },
  {
    key: "soc_efficacy_annual",
    title: "Annual SOC efficacy report",
    description:
      "Where a third-party/market SOC is used, obtain an annual SOC efficacy report using the Annexure-N quantifiable method.",
    cadence: "annual",
    standardCodes: ["DE.CM.S2"],
    clause: "14(d)(i)",
    owner: "SOC",
  },
  {
    key: "soc_functional_efficacy",
    title: "SOC functional efficacy review",
    description:
      "Review the functional efficacy of the SOC using the Annexure-N method — half-yearly for MIIs and Qualified REs, yearly for the remaining RE categories.",
    cadence: "half_yearly",
    cadenceByCategory: {
      mid_size: "annual",
      small_size: "annual",
      self_certification: "annual",
    },
    standardCodes: ["DE.CM.S3"],
    clause: "14(d)(ii)",
    owner: "SOC",
  },
  {
    key: "threat_hunting",
    title: "Quarterly threat hunting",
    description:
      "Conduct threat hunting leveraging threat intelligence, IOCs and IOAs at least quarterly.",
    cadence: "quarterly",
    standardCodes: ["DE.DP.S5"],
    clause: "14(o)",
    owner: "SOC",
  },
  {
    key: "mdceo_declaration",
    title: "Annual MD/CEO compliance declaration",
    description:
      "Submit the MD/CEO declaration of CSCRF compliance after the periodic audit (Annexure B of the SEBI CSCRF circular). For self-certification REs this declaration is the compliance route itself.",
    cadence: "annual",
    // Every RE files this — including self-certification REs, which are exempt
    // from PR.IP.S14 (the third-party audit) but not from the declaration.
    appliesTo: [
      "mii",
      "qualified",
      "mid_size",
      "small_size",
      "self_certification",
    ],
    standardCodes: ["PR.IP.S14"],
    clause: "1(p)",
    owner: "MD/CEO",
  },
  {
    key: "policy_review",
    title: "Annual cyber resilience policy review",
    description:
      "Review and re-approve the cyber security & cyber resilience policy by the Board/Partners/Proprietor annually.",
    cadence: "annual",
    standardCodes: ["GV.PO.S1"],
    clause: "10(a)",
    owner: "Board / CISO",
  },
  {
    key: "cci_self_assessment",
    title: "Cyber Capability Index (CCI) assessment",
    description:
      "Measure cyber resilience using the Cyber Capability Index (Annexure-K) — MIIs through a third-party assessment half-yearly, Qualified REs through self-assessment yearly — and report to governance bodies. (CCI applies only to MIIs and Qualified REs.)",
    cadence: "annual",
    cadenceByCategory: {
      mii: "half_yearly",
      qualified: "annual",
    },
    standardCodes: ["GV.OV.S4"],
    clause: "1(h)",
    owner: "CISO",
  },
  {
    key: "cert_in_incident_report",
    title: "CERT-In incident reporting (6 hours)",
    description:
      "Report cyber security incidents to CERT-In and the Exchange within the CERT-In-mandated timeline (6 hours of detection).",
    cadence: "event_driven",
    standardCodes: ["RS.MA.S1", "RS.CO.S3"],
    clause: "20(b)",
    owner: "CISO / IR Lead",
  },
];

export const SEBI_OBLIGATION_KEYS = new Set(SEBI_OBLIGATIONS.map((o) => o.key));

export function getObligationDef(key: string): ObligationDef | undefined {
  return SEBI_OBLIGATIONS.find((o) => o.key === key);
}

/**
 * Whether an obligation applies to an RE category (#282). Derived from the
 * official CSCRF Exemption Table: the obligation applies iff at least one of its
 * linked CSCRF standards is applicable (not exempt) for the category. An
 * obligation with no linked standards is treated as applying to every category
 * (a baseline statutory duty). This keeps obligation scope traceable to the same
 * official matrix that grades the assessment, with no separately authored list.
 */
export function obligationAppliesTo(
  def: ObligationDef,
  category: SebiReCategory,
): boolean {
  if (def.appliesTo) return def.appliesTo.includes(category);
  if (def.standardCodes.length === 0) return true;
  return def.standardCodes.some((code) => isStandardApplicable(code, category));
}

/** The obligations in scope for an RE category, in registry order (#282). */
export function scopeObligations(category: SebiReCategory): ObligationDef[] {
  return SEBI_OBLIGATIONS.filter((o) => obligationAppliesTo(o, category));
}

/**
 * The cadence that applies to an obligation for a given RE category (#283):
 * a per-category override when one is defined, otherwise the default cadence.
 */
export function cadenceForCategory(
  def: ObligationDef,
  category: SebiReCategory,
): Cadence {
  return def.cadenceByCategory?.[category] ?? def.cadence;
}

const DAY_MS = 86_400_000;

/** Interval in days for a scheduled cadence, or null for non-scheduled. */
export function cadenceIntervalDays(cadence: Cadence): number | null {
  switch (cadence) {
    case "quarterly":
      return 91;
    case "half_yearly":
      return 182;
    case "annual":
      return 365;
    default:
      return null; // continuous / event_driven / per_release have no fixed interval
  }
}

/**
 * Next due date for a scheduled obligation = lastCompletedAt + interval.
 * Returns null for non-scheduled cadences or when never completed.
 */
export function computeNextDue(
  cadence: Cadence,
  lastCompletedAt: Date | null,
): Date | null {
  const interval = cadenceIntervalDays(cadence);
  if (interval === null || !lastCompletedAt) return null;
  return new Date(lastCompletedAt.getTime() + interval * DAY_MS);
}

export type DueStatus =
  | "ongoing" // continuous controls
  | "event" // event-driven / per-release
  | "not_started" // scheduled but never completed
  | "ok" // completed, comfortably before next due
  | "due_soon" // within the warning window of next due
  | "overdue"; // past next due

/** Days before the next due date at which an obligation is flagged "due soon". */
export const DUE_SOON_WINDOW_DAYS = 30;

export function dueStatus(
  cadence: Cadence,
  lastCompletedAt: Date | null,
  now: Date,
): DueStatus {
  if (cadence === "continuous") return "ongoing";
  if (cadence === "event_driven" || cadence === "per_release") return "event";
  if (!lastCompletedAt) return "not_started";
  const next = computeNextDue(cadence, lastCompletedAt);
  if (!next) return "not_started";
  const diffDays = Math.floor((next.getTime() - now.getTime()) / DAY_MS);
  if (diffDays < 0) return "overdue";
  if (diffDays <= DUE_SOON_WINDOW_DAYS) return "due_soon";
  return "ok";
}

/** A minimal per-org obligation tracking record (subset of SebiObligationRecord). */
export type ObligationRecordInput = {
  obligationKey: string;
  lastCompletedAt: Date | null;
};

export type OverdueObligation = {
  key: string;
  title: string;
  /** The next-due date that has now lapsed. */
  dueAt: Date;
};

/**
 * Obligations that are OVERDUE for an org (#284 escalation). Considers only
 * obligations in scope for the category, on their category-specific cadence, and
 * flags those whose computed next-due date has passed. An obligation with no
 * tracking record (never completed) is "not started", not overdue — so only a
 * lapsed prior completion escalates here, mirroring the DSR/incident pattern.
 * Pure: `now` is injected.
 */
export function overdueObligations(
  records: ObligationRecordInput[],
  category: SebiReCategory,
  now: Date,
): OverdueObligation[] {
  const lastByKey = new Map(
    records.map((r) => [r.obligationKey, r.lastCompletedAt]),
  );
  const out: OverdueObligation[] = [];
  for (const o of scopeObligations(category)) {
    const last = lastByKey.get(o.key) ?? null;
    const cadence = cadenceForCategory(o, category);
    if (dueStatus(cadence, last, now) !== "overdue") continue;
    const due = computeNextDue(cadence, last);
    if (due) out.push({ key: o.key, title: o.title, dueAt: due });
  }
  return out;
}

export type ObligationSummary = {
  total: number;
  overdue: number;
  dueSoon: number;
  notStarted: number;
  ok: number;
  ongoing: number;
  event: number;
};

/** Roll up due statuses for a set of (cadence, lastCompletedAt) records. */
export function summarizeObligations(
  rows: { cadence: Cadence; lastCompletedAt: Date | null }[],
  now: Date,
): ObligationSummary {
  const s: ObligationSummary = {
    total: rows.length,
    overdue: 0,
    dueSoon: 0,
    notStarted: 0,
    ok: 0,
    ongoing: 0,
    event: 0,
  };
  for (const r of rows) {
    switch (dueStatus(r.cadence, r.lastCompletedAt, now)) {
      case "overdue":
        s.overdue++;
        break;
      case "due_soon":
        s.dueSoon++;
        break;
      case "not_started":
        s.notStarted++;
        break;
      case "ok":
        s.ok++;
        break;
      case "ongoing":
        s.ongoing++;
        break;
      case "event":
        s.event++;
        break;
    }
  }
  return s;
}
