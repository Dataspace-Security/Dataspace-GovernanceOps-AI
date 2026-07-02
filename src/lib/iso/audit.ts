// Pure internal-audit (clause 9.2) rollup lib. No DB/auth imports.

export const ISO_AUDIT_STATUSES = [
  "planned",
  "scheduled",
  "fieldwork",
  "reporting",
  "closed",
] as const;
export type IsoAuditStatus = (typeof ISO_AUDIT_STATUSES)[number];

export const ISO_FINDING_TYPES = [
  "major",
  "minor",
  "observation",
  "opportunity",
] as const;
export type IsoFindingType = (typeof ISO_FINDING_TYPES)[number];

export const ISO_FINDING_STATUSES = [
  "open",
  "in_progress",
  "verified",
  "closed",
] as const;
export type IsoFindingStatus = (typeof ISO_FINDING_STATUSES)[number];

export type AuditLite = {
  status: string;
  findings: { type: string; status: string }[];
};

export type AuditRollup = {
  totalAudits: number;
  closedAudits: number;
  /** Audits not yet closed (in any earlier status). */
  openAudits: number;
  /** Findings not yet verified/closed (open CAPAs). */
  openFindings: number;
  /** Open major nonconformities — the ones that block certification. */
  openMajor: number;
};

const isClosedFinding = (s: string) => s === "verified" || s === "closed";

export function auditRollup(audits: AuditLite[]): AuditRollup {
  let closedAudits = 0;
  let openFindings = 0;
  let openMajor = 0;
  for (const a of audits) {
    if (a.status === "closed") closedAudits++;
    for (const f of a.findings) {
      if (!isClosedFinding(f.status)) {
        openFindings++;
        if (f.type === "major") openMajor++;
      }
    }
  }
  return {
    totalAudits: audits.length,
    closedAudits,
    openAudits: audits.length - closedAudits,
    openFindings,
    openMajor,
  };
}
