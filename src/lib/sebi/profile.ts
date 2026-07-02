/**
 * SEBI CSCRF Regulated-Entity (RE) profiling + OFFICIAL graded scoping.
 *
 * Source of truth: SEBI master CSCRF circular
 *   SEBI/HO/ITD-1/ITD_CSC_EXT/P/CIR/2024/113, dated August 20, 2024 (Version 1.0)
 *   — Section 2 "Thresholds for REs' categorization" (Tables 3–13, pp. 39–43)
 *   — Section 8 "Exemption Table" (Tables 25 & 26, pp. 77–78).
 *
 * CSCRF applies a GRADED approach over five RE categories. The category is
 * decided at the start of the financial year from the previous-FY data and held
 * for the year; where an RE falls under more than one category, the HIGHEST
 * category applies (circular §2, clause 23).
 *
 * The full framework applies to MIIs and Qualified REs (no exemptions). Mid-size,
 * Small-size and Self-certification REs are EXEMPT from the specific standards
 * listed in the official Exemption Table — transcribed verbatim below. (For
 * Mid-/Small-/Self-cert REs the exemptions are conditional on being onboarded to
 * Market SOC; we treat the post-exemption set as the applicable scope.)
 *
 * Pure module — no DB, no Next, fully unit-testable.
 */

import type { SebiStandard } from "../../../prisma/seed-data/sebi-cscrf-catalog";

export type SebiReCategory =
  | "mii"
  | "qualified"
  | "mid_size"
  | "small_size"
  | "self_certification";

export type SebiCategorySource = "self_declared" | "admin_override";

export type ReCategoryMeta = {
  key: SebiReCategory;
  label: string;
  description: string;
};

/** The five CSCRF RE categories, most-to-least onerous. Order is canonical. */
export const SEBI_RE_CATEGORIES: ReCategoryMeta[] = [
  {
    key: "mii",
    label: "Market Infrastructure Institution (MII)",
    description:
      "Stock exchanges, clearing corporations and depositories (KRAs and QRTAs are treated at par with MIIs). The full CSCRF applies — no exemptions.",
  },
  {
    key: "qualified",
    label: "Qualified RE",
    description:
      "Large regulated entities above SEBI's qualified-RE thresholds. The full CSCRF applies — no exemptions.",
  },
  {
    key: "mid_size",
    label: "Mid-size RE",
    description:
      "Mid-size regulated entities. Exempt from 9 standards (CSCRF Table 26) when onboarded to Market SOC.",
  },
  {
    key: "small_size",
    label: "Small-size RE",
    description:
      "Small-size regulated entities. Exempt from 46 standards (CSCRF Table 25) when onboarded to Market SOC.",
  },
  {
    key: "self_certification",
    label: "Self-certification RE",
    description:
      "Smallest regulated entities permitted to self-certify. Exempt from the 46 Table-25 standards plus PR.IP.S14 (periodic cyber audit) and EV.ST.S5 (periodic posture evaluation).",
  },
];

/* ── Official Exemption Table (CSCRF §8, pp.77–78) ─────────────────────────── */

/**
 * Table 25 — standards exempted for Small-size REs and Self-certification REs.
 * Transcribed verbatim from the circular.
 */
const TABLE_25_EXEMPT: readonly string[] = [
  "GV.OC.S1",
  "GV.OC.S3",
  "GV.RR.S1",
  "GV.RR.S4",
  "GV.RR.S5",
  "GV.OV.S1",
  "GV.OV.S2",
  "GV.OV.S3",
  "GV.OV.S4",
  "GV.RM.S1",
  "GV.RM.S2",
  "GV.RM.S3",
  "GV.RM.S4",
  "GV.SC.S1",
  "GV.SC.S2",
  "GV.SC.S3",
  "GV.SC.S6",
  "GV.SC.S7",
  "ID.AM.S2",
  "ID.AM.S6",
  "ID.RA.S1",
  "ID.RA.S2",
  "ID.RA.S3",
  "ID.RA.S5",
  "PR.AA.S4",
  "PR.AA.S15",
  "PR.AA.S16",
  "PR.AA.S17",
  "PR.DS.S1",
  "PR.DS.S5",
  "PR.DS.S6",
  "PR.IP.S3",
  "PR.IP.S16",
  "PR.IP.S17",
  "PR.MA.S1",
  "PR.MA.S2",
  "DE.CM.S4",
  "DE.DP.S4",
  "DE.DP.S5",
  "RS.MA.S2",
  "RS.MA.S3",
  "RS.MA.S5",
  "EV.ST.S1",
  "EV.ST.S2",
  "EV.ST.S3",
  "EV.ST.S4",
];

/**
 * Self-certification REs are additionally exempt (beyond Table 25) from periodic
 * cyber audit (PR.IP.S14) and periodic posture evaluation (EV.ST.S5).
 */
const SELF_CERT_EXTRA_EXEMPT: readonly string[] = ["PR.IP.S14", "EV.ST.S5"];

/** Table 26 — standards exempted for Mid-size REs. Transcribed verbatim. */
const TABLE_26_EXEMPT: readonly string[] = [
  "GV.OV.S4",
  "ID.RA.S3",
  "PR.DS.S5",
  "PR.DS.S6",
  "PR.IP.S16",
  "PR.IP.S17",
  "DE.DP.S4",
  "DE.DP.S5",
  "RS.MA.S5",
];

/**
 * The official per-category exemption sets (bare CSCRF standard codes). MIIs and
 * Qualified REs have no exemptions — the full framework applies.
 */
export const EXEMPT_STANDARD_CODES: Record<
  SebiReCategory,
  ReadonlySet<string>
> = {
  mii: new Set(),
  qualified: new Set(),
  mid_size: new Set(TABLE_26_EXEMPT),
  small_size: new Set(TABLE_25_EXEMPT),
  self_certification: new Set([...TABLE_25_EXEMPT, ...SELF_CERT_EXTRA_EXEMPT]),
};

/* ── Official entity-wise categorization thresholds (CSCRF §2, pp.39–43) ───── */

export type ReCategorizationRule = {
  /** SEBI RE / intermediary type. */
  entity: string;
  /** What is measured to place the entity in a category. */
  criterion: string;
  /** Threshold text per category (omit a category if not applicable). */
  selfCertification?: string;
  smallSize?: string;
  midSize?: string;
  qualified?: string;
  mii?: string;
  note?: string;
};

/**
 * Entity-wise categorization criteria & thresholds (Tables 3–13). Reference data
 * used by the profiling wizard to guide a correct self-declaration; the category
 * is validated by the reporting authority at compliance submission.
 */
export const RE_CATEGORIZATION_CRITERIA: ReCategorizationRule[] = [
  {
    entity: "Alternative Investment Fund (AIF)",
    criterion: "AUM",
    selfCertification: "< ₹100 crore",
    smallSize: "₹100 crore – < ₹500 crore",
    midSize: "₹500 crore – < ₹1000 crore",
    qualified: "₹1000 crore and above",
  },
  {
    entity: "Stock broker (client-based / proprietary)",
    criterion: "Active client base (as per UCC)",
    selfCertification: "≤ 10,000 active clients (no IBT/Algo facility)",
    smallSize: "> 10,000 and ≤ 50,000; or ≤ 10,000 with IBT/Algo facility",
    midSize: "> 50,000 and ≤ 5,00,000",
    qualified: "> 5,00,000",
    note: "Qualified Stock Brokers (QSBs) per SEBI 2023 circular are Qualified REs.",
  },
  {
    entity: "Custodian",
    criterion: "AUC",
    smallSize: "< ₹1 lakh crore",
    midSize: "₹1 lakh crore – < ₹10 lakh crore",
    qualified: "₹10 lakh crore and above",
  },
  {
    entity: "Depository Participant (DP)",
    criterion: "Type of DP",
    midSize: "Non-institutional DP",
    qualified: "Institutional DP",
  },
  {
    entity: "Merchant Banker (MB)",
    criterion: "Nature of activity",
    smallSize: "All other MBs (not in the higher rows)",
    midSize:
      "Engaged in issue management (IPO/FPO/SME/buy-back/open offer, etc.)",
    qualified:
      "Part of a conglomerate / Systemically Important Financial Institution",
  },
  {
    entity: "Mutual Fund (MF) / AMC",
    criterion: "AUM",
    smallSize: "< ₹10,000 crore",
    midSize: "₹10,000 crore – < ₹1 lakh crore",
    qualified: "₹1 lakh crore and above",
  },
  {
    entity: "Portfolio Manager",
    criterion: "AUM",
    selfCertification: "< ₹1000 crore",
    smallSize: "₹1000 crore – < ₹3000 crore",
    midSize: "₹3000 crore and above",
  },
  {
    entity: "Registrar & Transfer Agent (RTA)",
    criterion: "Number of folios serviced",
    smallSize: "10,000 – < 1 crore",
    midSize: "1 crore – < 2 crore",
    mii: "QRTAs",
    note: "RTAs servicing < 10,000 folios are excluded from CSCRF compliance.",
  },
  {
    entity: "Venture Capital Fund (VCF)",
    criterion: "Sum of corpus of all schemes",
    selfCertification: "< ₹100 crore",
    smallSize: "₹100 crore – < ₹500 crore",
    midSize: "₹500 crore – < ₹1000 crore",
    qualified: "₹1000 crore and above",
  },
];

/** Entities with a fixed category (no threshold) per CSCRF §2. */
export const RE_FIXED_CATEGORY: { entity: string; rule: string }[] = [
  {
    entity: "Collective Investment Scheme (CIS)",
    rule: "Self-certification RE",
  },
  { entity: "Credit Rating Agency (CRA)", rule: "Self-certification RE" },
  {
    entity: "KYC Registration Agency (KRA)",
    rule: "Treated at par with MIIs",
  },
  {
    entity: "Debenture Trustee (DT)",
    rule: "Self-certification RE (excluded if no new listed-debt issuer added in last 3 FYs)",
  },
  {
    entity: "Non-individual Investment Adviser (IA)",
    rule: "Small-size RE",
  },
];

/** RE types SEBI excludes from CSCRF compliance submission (CSCRF §2). */
export const RE_EXCLUDED_TYPES: string[] = [
  "Foreign Portfolio Investors (FPIs)",
  "Foreign Venture Capital Investors (FVCI)",
  "Qualified Depository Participants (QDPs)",
  "REITs / InvITs",
  "Vault Managers",
  "Limited Purpose Clearing Corporation (LPCC)",
  "Individual Investment Advisers (IAs)",
];

/** Common SEBI RE types (free-form select; does not itself drive scoping). */
export const SEBI_RE_TYPES: { key: string; label: string }[] = [
  { key: "stock_broker", label: "Stock Broker / Trading Member" },
  { key: "depository_participant", label: "Depository Participant" },
  { key: "mutual_fund", label: "Mutual Fund / AMC" },
  { key: "portfolio_manager", label: "Portfolio Manager" },
  { key: "investment_adviser", label: "Investment Adviser" },
  { key: "research_analyst", label: "Research Analyst" },
  { key: "merchant_banker", label: "Merchant Banker" },
  { key: "kra", label: "KYC Registration Agency (KRA)" },
  { key: "rta", label: "Registrar & Transfer Agent (RTA)" },
  { key: "aif", label: "Alternative Investment Fund (AIF)" },
  { key: "credit_rating_agency", label: "Credit Rating Agency" },
  { key: "custodian", label: "Custodian" },
  {
    key: "mii",
    label: "Market Infrastructure Institution (Exchange/CC/Depository)",
  },
  { key: "other", label: "Other SEBI-regulated intermediary" },
];

const CATEGORY_KEYS = new Set<string>(SEBI_RE_CATEGORIES.map((c) => c.key));
const RE_TYPE_KEYS = new Set<string>(SEBI_RE_TYPES.map((t) => t.key));

export function isReCategory(value: unknown): value is SebiReCategory {
  return typeof value === "string" && CATEGORY_KEYS.has(value);
}

export function isReType(value: unknown): boolean {
  return typeof value === "string" && RE_TYPE_KEYS.has(value);
}

export function getCategoryMeta(category: SebiReCategory): ReCategoryMeta {
  const meta = SEBI_RE_CATEGORIES.find((c) => c.key === category);
  if (!meta) throw new Error(`unknown-re-category:${category}`);
  return meta;
}

/* ── Standard applicability (official exemption matrix) ────────────────────── */

/** Strip the seed prefix: "SEBI-GV.OC.S1" → "GV.OC.S1". */
export function bareStandardCode(code: string): string {
  return code.replace(/^SEBI-/, "");
}

/** Whether a CSCRF standard CODE is in scope (not exempted) for a category. */
export function isStandardApplicable(
  code: string,
  category: SebiReCategory,
): boolean {
  return !EXEMPT_STANDARD_CODES[category].has(bareStandardCode(code));
}

/** Whether a single standard is in scope for the given RE category. */
export function isStandardInScope(
  standard: Pick<SebiStandard, "code">,
  category: SebiReCategory,
): boolean {
  return isStandardApplicable(standard.code, category);
}

/** Filter the catalog down to the standards in scope for a category. */
export function scopeStandards<T extends Pick<SebiStandard, "code">>(
  standards: T[],
  category: SebiReCategory,
): T[] {
  return standards.filter((s) => isStandardInScope(s, category));
}

export type CategoryScopeSummary = {
  category: SebiReCategory;
  label: string;
  inScope: number;
  total: number;
  /** Standards exempted for this category by the official Exemption Table. */
  exemptCount: number;
};

/** A summary of how many standards apply to a category vs the full catalog. */
export function categoryScopeSummary(
  standards: Pick<SebiStandard, "code">[],
  category: SebiReCategory,
): CategoryScopeSummary {
  const meta = getCategoryMeta(category);
  const inScope = standards.filter((s) =>
    isStandardInScope(s, category),
  ).length;
  return {
    category,
    label: meta.label,
    inScope,
    total: standards.length,
    exemptCount: standards.length - inScope,
  };
}
