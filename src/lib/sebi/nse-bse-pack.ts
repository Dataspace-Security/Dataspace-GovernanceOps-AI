/**
 * NSE/BSE "upload pack" — pure builders that pre-fill the four SEBI CSCRF audit
 * Excel templates a Stock-Broking RE uploads to the NSE/BSE portal, from data the
 * app already holds. Each builder takes an injected typed input (NO Prisma / Next)
 * and returns Sheet[] for buildXlsx, so they are unit-testable with no DB.
 *
 * Fidelity rules: template headers + fixed scaffold rows are reproduced verbatim
 * so portal ingest accepts the file; auditor/governance free-text columns are left
 * genuinely blank (never fabricated); the only "official" text emitted is the org's
 * own data + the seeded CSCRF scaffold (see nse-bse-tor-scaffold.ts).
 *
 * Pure module — no DB, no Next.
 */

import type { Cell, Sheet } from "../xlsx";
import { bareStandardCode } from "./profile";
import { auditCoverageVerdict } from "./auditor-pack";
import {
  EXCEPTION_SOURCE_LABEL,
  EXCEPTION_CATEGORY_LABEL,
  type ExceptionSource,
  type ExceptionCategory,
} from "./exceptions";
import {
  TOR_TYPE9_SHEET_NAME,
  TOR_TYPE9_HEADER,
  TOR_TYPE9_TOP_ROW,
  TOR_TYPE9_META_ROW,
  TOR_TYPE9_ROWS,
} from "./nse-bse-tor-scaffold";

export type ItemStatus = "implemented" | "partial" | "na" | "not_implemented";

/** Verbatim NSE/BSE template filenames (used by the routes + ZIP entries). */
export const NSE_BSE_FILENAMES = {
  scope: "SCOPE_OF_AUDIT_TEMPLATE.xlsx",
  tor: "CYBERSEC_AUDIT_Medium REs_TOR_TYPE_9_TEMPLATE.xlsx",
  exception: "RE_EXCEPTION_FORMAT_TEMPLATE.xlsx",
  declaration: "AUDITOR_DECLARATION_TEMPLATE.xlsx",
} as const;

/* ── Verbatim template headers ──────────────────────────────────────────────── */

export const SCOPE_OF_AUDIT_HEADER: string[] = [
  "Sr.No.",
  "List of IT infrastructure/ Geographical locations/ Third-party vendors",
  "Details (assets ID, asset name, applications, etc.) of the Infrastructure assessed",
];

export const AUDITOR_DECLARATION_HEADER: string[] = [
  "S.No",
  "Area",
  "Details of the audit area",
  "Is the Entity Compliant? (Yes/No)",
  "Auditors Comment",
];

export const EXCEPTION_FORMAT_HEADER: string[] = [
  "Sr.No.",
  "Standard of CSCRF",
  "Description of noncompliance",
  "Auditor observation",
  "Auditor recommendation",
  "Management comments",
  "Comment of IT Committee for REs",
  "Comments of Board of RE",
  "Comments of Board of Trustee (wherever applicable)",
  "Status of noncompliance (open/closed)",
  "Repeat observation in last 3 audits",
  "Deadline for corrective action",
  "Risk category of noncompliance",
];

/* ── Scope of Audit ─────────────────────────────────────────────────────────── */

/** Matches the Prisma SebiScopeLocationType enum values. */
export type ScopeLocation =
  | "pdc"
  | "dr"
  | "near_site"
  | "colocation"
  | "cloud"
  | "third_party"
  | "others";

/** The fixed infrastructure categories (verbatim template column B), in order. */
export const SCOPE_LOCATION_LABEL: Record<ScopeLocation, string> = {
  pdc: "PDC",
  dr: "DR",
  near_site: "Near-site",
  colocation: "Co-location Facility (if applicable)",
  cloud: "Cloud Infrastructure",
  third_party: "Third-party service provider",
  others: "Others",
};

const SCOPE_ORDER: ScopeLocation[] = [
  "pdc",
  "dr",
  "near_site",
  "colocation",
  "cloud",
  "third_party",
  "others",
];

export type ScopeAsset = {
  name: string;
  owner?: string | null;
  criticality?: string | null;
  dataTypes?: string[];
  scopeLocationType?: ScopeLocation | null;
  location?: string | null;
  hostingType?: string | null;
  notes?: string | null;
};

export type ScopeVendor = {
  name: string;
  critical?: boolean;
  notes?: string | null;
};

function assetDetail(a: ScopeAsset): string {
  const parts: string[] = [a.name.trim()];
  if (a.criticality) parts.push(`criticality: ${a.criticality}`);
  if (a.owner) parts.push(`owner: ${a.owner}`);
  if (a.dataTypes && a.dataTypes.length) parts.push(a.dataTypes.join(", "));
  if (a.location) parts.push(a.location);
  if (a.hostingType) parts.push(a.hostingType);
  if (a.notes) parts.push(a.notes);
  return parts.join(" - ");
}

/**
 * SCOPE_OF_AUDIT: the 7 fixed infrastructure-category rows, each with the org's
 * assets of that category aggregated into the "Details" cell (third-party row also
 * includes supply-chain vendors). Assets with no category fall under "Others".
 */
export function buildScopeOfAuditSheets(input: {
  assets: ScopeAsset[];
  vendors: ScopeVendor[];
}): Sheet[] {
  const byCat = new Map<ScopeLocation, string[]>();
  for (const t of SCOPE_ORDER) byCat.set(t, []);
  for (const a of input.assets) {
    const t = (a.scopeLocationType ?? "others") as ScopeLocation;
    (byCat.get(t) ?? byCat.get("others"))!.push(assetDetail(a));
  }
  for (const v of input.vendors) {
    const line =
      v.name.trim() +
      (v.critical ? " (critical)" : "") +
      (v.notes ? ` - ${v.notes}` : "");
    byCat.get("third_party")!.push(line);
  }
  const rows: Cell[][] = [SCOPE_OF_AUDIT_HEADER];
  SCOPE_ORDER.forEach((t, i) => {
    rows.push([i + 1, SCOPE_LOCATION_LABEL[t], byCat.get(t)!.join("\n")]);
  });
  return [{ name: "Sheet1", rows }];
}

/* ── Auditor Declaration ────────────────────────────────────────────────────── */

export type AssessmentItemLite = {
  code: string; // UniversalControl.code, e.g. "SEBI-GV.PO.S1"
  status: ItemStatus;
  applicable: boolean;
};

/** The 10 fixed declaration areas (verbatim labels) mapped to CSCRF sub-codes. */
export const AUDIT_AREAS: {
  sNo: number;
  label: string;
  details: string;
  subCodes: string[];
}[] = [
  {
    sNo: 1,
    label: "Cybersecurity and Cyber resilience policy",
    details:
      "Board-approved cybersecurity & cyber-resilience policy, roles and governance.",
    subCodes: ["GV.PO", "GV.RR", "GV.OC", "GV.OV"],
  },
  {
    sNo: 2,
    label: "Asset Inventory",
    details: "Identification and up-to-date inventory of IT/OT/IS assets.",
    subCodes: ["ID.AM"],
  },
  {
    sNo: 3,
    label: "Risk assessment and Risk management",
    details: "Cyber risk assessment and risk-management processes.",
    subCodes: ["ID.RA", "GV.RM"],
  },
  {
    sNo: 4,
    label: "Supply chain risk management",
    details: "Third-party / supply-chain risk management and SBOM.",
    subCodes: ["GV.SC"],
  },
  {
    sNo: 5,
    label: "Awareness and Training",
    details: "Cybersecurity awareness and role-based training.",
    subCodes: ["PR.AT"],
  },
  {
    sNo: 6,
    label: "Data security",
    details:
      "Data protection, access control and information-protection processes.",
    subCodes: ["PR.DS", "PR.AA", "PR.IP", "PR.MA"],
  },
  {
    sNo: 7,
    label: "Security continuous monitoring",
    details: "Continuous monitoring and detection processes.",
    subCodes: ["DE.CM", "DE.DP"],
  },
  {
    sNo: 8,
    label: "SOC efficacy",
    details: "Security Operations Centre and its functional efficacy.",
    subCodes: ["DE.CM"],
  },
  {
    sNo: 9,
    label: "Incident Management and Response",
    details: "Incident detection, analysis, response and communication.",
    subCodes: ["RS.MA", "RS.AN", "RS.CO", "RS.IM"],
  },
  {
    sNo: 10,
    label: "Incident recovery planning",
    details: "Recovery planning, restoration and post-incident improvement.",
    subCodes: ["RC.RP", "RC.CO", "RC.IM"],
  },
];

export type SubCodeRollup = {
  implemented: number;
  partial: number;
  notImplemented: number;
  na: number;
  total: number;
};

/** Whether a bare standard code falls under one of the given two-segment sub-codes. */
function matchesSubCode(bare: string, subCodes: string[]): boolean {
  return subCodes.some((s) => bare === s || bare.startsWith(s + "."));
}

/** Roll up assessment-item statuses for the standards under the given sub-codes. */
export function rollupBySubCode(
  items: AssessmentItemLite[],
  subCodes: string[],
): SubCodeRollup {
  const r: SubCodeRollup = {
    implemented: 0,
    partial: 0,
    notImplemented: 0,
    na: 0,
    total: 0,
  };
  for (const it of items) {
    if (!matchesSubCode(bareStandardCode(it.code), subCodes)) continue;
    r.total++;
    if (!it.applicable || it.status === "na") r.na++;
    else if (it.status === "implemented") r.implemented++;
    else if (it.status === "partial") r.partial++;
    else r.notImplemented++;
  }
  return r;
}

/**
 * AUDITOR_DECLARATION: the 10 fixed areas, each with a Yes/No/N-A compliance verdict
 * rolled up from the org's assessment + a counts comment. When the org has no SEBI
 * assessment, every verdict is N/A and the comment says so.
 */
export function buildAuditorDeclarationSheets(input: {
  items: AssessmentItemLite[];
  hasAssessment: boolean;
}): Sheet[] {
  const rows: Cell[][] = [AUDITOR_DECLARATION_HEADER];
  for (const area of AUDIT_AREAS) {
    const r = rollupBySubCode(input.items, area.subCodes);
    const verdict = input.hasAssessment
      ? auditCoverageVerdict(r.implemented, r.partial, r.total, r.na)
      : "N/A";
    const compliant =
      verdict === "Compliant" ? "Yes" : verdict === "N/A" ? "N/A" : "No";
    let comment: string;
    if (!input.hasAssessment) {
      comment = "No SEBI CSCRF self-assessment on record.";
    } else if (r.total === 0) {
      comment = "No in-scope standards for this RE category.";
    } else {
      const applicable = r.total - r.na;
      const open = applicable - r.implemented - r.partial;
      const bits = [
        `${r.implemented} of ${applicable} in-scope standards implemented`,
      ];
      if (r.partial) bits.push(`${r.partial} partial`);
      if (open > 0) bits.push(`${open} open`);
      if (r.na) bits.push(`${r.na} not applicable`);
      comment = bits.join(", ") + ".";
    }
    rows.push([area.sNo, area.label, area.details, compliant, comment]);
  }
  return [{ name: "Sheet1", rows }];
}

/* ── RE Exception Format ────────────────────────────────────────────────────── */

export type ExceptionRow = {
  standardCode?: string | null;
  title: string;
  description?: string | null;
  source: ExceptionSource;
  category: ExceptionCategory;
  riskRating: string;
  boardApproved: boolean;
  approvedTimeline?: Date | string | null;
  closed: boolean;
  notes?: string | null;
};

function fmtDate(d: Date | string | null | undefined): string {
  if (!d) return "";
  const iso = typeof d === "string" ? d : d.toISOString();
  return iso.slice(0, 10);
}

/**
 * RE_EXCEPTION_FORMAT: one row per exception from the register. Auditor/IT-Committee/
 * Board/Trustee comment columns and "repeat observation" are left blank for manual
 * fill (not derivable from app data); they keep their exact header positions.
 */
export function buildExceptionFormatSheets(input: {
  exceptions: ExceptionRow[];
}): Sheet[] {
  const rows: Cell[][] = [EXCEPTION_FORMAT_HEADER];
  input.exceptions.forEach((e, i) => {
    const desc =
      (e.description && e.description.trim()) ||
      `${e.title} (${EXCEPTION_SOURCE_LABEL[e.source]} - ${EXCEPTION_CATEGORY_LABEL[e.category]})`;
    const boardComment = e.boardApproved
      ? "Board approved" +
        (e.approvedTimeline
          ? `; closure by ${fmtDate(e.approvedTimeline)}`
          : "")
      : "";
    rows.push([
      i + 1,
      e.standardCode ?? "",
      desc,
      "", // Auditor observation
      "", // Auditor recommendation
      e.notes ?? "", // Management comments
      "", // Comment of IT Committee for REs
      boardComment, // Comments of Board of RE
      "", // Comments of Board of Trustee
      e.closed ? "closed" : "open",
      "", // Repeat observation in last 3 audits
      fmtDate(e.approvedTimeline), // Deadline for corrective action
      e.riskRating,
    ]);
  });
  return [{ name: "Sheet1", rows }];
}

/* ── Cyber-Audit ToR (Type 9, Mid-size RE) ──────────────────────────────────── */

/** Worst (most severe) status across a clause's mapped standard IDs. */
function worstStatus(
  ids: string[],
  findings: Record<string, ItemStatus>,
): ItemStatus | null {
  let worst: ItemStatus | null = null;
  const rank: Record<ItemStatus, number> = {
    not_implemented: 3,
    partial: 2,
    implemented: 1,
    na: 0,
  };
  for (const id of ids) {
    const s = findings[id];
    if (!s) continue;
    if (worst === null || rank[s] > rank[worst]) worst = s;
  }
  return worst;
}

/**
 * CYBERSEC_AUDIT ToR (Type-9, Mid-size RE): reproduces the official template scaffold
 * verbatim (clause numbers + CSCRF standard IDs + standard text + the portal header /
 * machinery rows) and overlays a light pre-fill — for clauses the org's own assessment
 * marks not-implemented/partial, the "Description of finding(s)" cell flags a gap for
 * the auditor to verify, and evidence file names are listed where present. All other
 * (auditor-judgment) columns are left blank.
 */
export function buildTorCyberAuditSheets(input: {
  findings: Record<string, ItemStatus>;
  evidence?: Record<string, string[]>;
  hasAssessment: boolean;
}): Sheet[] {
  const rows: Cell[][] = [
    [...TOR_TYPE9_TOP_ROW],
    [...TOR_TYPE9_HEADER],
    [...TOR_TYPE9_META_ROW],
  ];
  for (const row of TOR_TYPE9_ROWS) {
    const cells: Cell[] = [
      row.area,
      row.id,
      row.clause,
      row.standardId,
      row.text,
    ];
    while (cells.length < TOR_TYPE9_HEADER.length) cells.push("");
    if (input.hasAssessment) {
      const ids = row.standardId
        .split(/[,\s]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      const status = worstStatus(ids, input.findings);
      if (status === "not_implemented") {
        cells[5] =
          "Self-assessment indicates this standard is not yet implemented; auditor to verify.";
      } else if (status === "partial") {
        cells[5] =
          "Self-assessment indicates partial implementation; auditor to verify.";
      }
      if (input.evidence) {
        const ev = ids.flatMap((id) => input.evidence?.[id] ?? []);
        if (ev.length) cells[16] = Array.from(new Set(ev)).join("; ");
      }
    }
    rows.push(cells);
  }
  return [{ name: TOR_TYPE9_SHEET_NAME, rows }];
}
